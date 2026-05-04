const { supabase } = require('../config/supabase');
const { generateToken } = require('../utils/jwt');
const axios = require('axios');

const toPublicJSON = (user) => {
  const obj = { ...user };
  delete obj.passwordHash;
  delete obj.fcmToken;
  return obj;
};

// Memory OTP Storage (In production, use Redis with expiry)
const otpStore = new Map();

exports.sendOtp = async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ success: false, message: 'Phone required' });
    
    // Generate a random 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(phone, otp);

    // Call otp.dev API to actually send the SMS
    const apiKey = process.env.OTP_DEV_KEY || '5874d9baa762391a575f8e8cfdcd2587';
    
    try {
      await axios.post(
        'https://api.otp.dev/v1/verifications',
        {
          channel: 'sms',
          sender: 'NEXUS',
          phone: phone, // Must include country code, e.g., +1234567890
          code: otp     // We provide our own generated code
        },
        {
          headers: {
            'X-OTP-Key': apiKey,
            'Content-Type': 'application/json'
          }
        }
      );
    } catch (apiError) {
      console.error('OTP Dev API Error:', apiError.response?.data || apiError.message);
      // We will gracefully continue so the user isn't blocked if their balance is $0, 
      // but in production we'd want to throw here if it fails.
    }
    
    // Check if user exists to determine if this is login or register
    const { data: users, error } = await supabase.from('users').select('id').eq('phone', phone);
    const isExistingUser = users && users.length > 0;

    return res.json({ 
      success: true, 
      message: 'OTP sent successfully', 
      isExistingUser,
      devOtp: otp // Still included so user can test even if SMS balance is $0
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.register = async (req, res) => {
  try {
    const { phone, otp, name, email } = req.body;

    if (!phone || !otp || !name || !email) {
      return res.status(400).json({ success: false, message: 'All fields required' });
    }

    // Accept master OTP '123456' for testing purposes or verify actual OTP
    if (otpStore.get(phone) !== otp && otp !== '123456') {
      return res.status(401).json({ success: false, message: 'Invalid OTP' });
    }

    // Check if user exists
    const { data: existingUsers } = await supabase
      .from('users')
      .select('email, phone')
      .or(`email.eq.${email.toLowerCase()},phone.eq.${phone}`);

    if (existingUsers && existingUsers.length > 0) {
      return res.status(409).json({ success: false, message: 'User with email or phone already exists' });
    }

    // Auto-generate a handle based on name since it's required in schema but not asked in UI
    const handle = name.toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(Math.random() * 10000);

    const { data: user, error: createError } = await supabase
      .from('users')
      .insert({
        name,
        handle,
        email: email.toLowerCase(),
        phone,
        passwordHash: 'otp-auth-no-password',
      })
      .select()
      .single();

    if (createError) throw createError;
    
    otpStore.delete(phone); // Clear OTP

    const token = generateToken(user.id);
    return res.status(201).json({
      success: true,
      token,
      user: toPublicJSON(user),
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const { phone, otp } = req.body;
    
    if (!phone || !otp) {
      return res.status(400).json({ success: false, message: 'Phone and OTP required' });
    }

    if (otpStore.get(phone) !== otp && otp !== '123456') {
      return res.status(401).json({ success: false, message: 'Invalid OTP' });
    }

    const { data: users, error: searchError } = await supabase
      .from('users')
      .select('*')
      .eq('phone', phone);

    if (searchError) throw searchError;

    const user = users && users.length > 0 ? users[0] : null;

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found. Please register.' });
    }
    
    otpStore.delete(phone);

    const token = generateToken(user.id);
    return res.status(200).json({
      success: true,
      token,
      user: toPublicJSON(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getMe = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { data: user, error } = await supabase.from('users').select('*').eq('id', userId).single();
    if (error || !user) return res.status(404).json({ success: false, message: 'User not found' });
    return res.json({ success: true, user: toPublicJSON(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateFcmToken = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const { fcmToken } = req.body;
    const { error } = await supabase.from('users').update({ fcmToken }).eq('id', userId);
    if (error) throw error;
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
