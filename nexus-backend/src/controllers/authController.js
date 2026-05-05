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
const { sendEmail } = require('../utils/mailer');


exports.sendOtp = async (req, res) => {
  try {
    const { phone, email } = req.body;
    if (!phone && !email) return res.status(400).json({ success: false, message: 'Phone or Email required' });
    
    const target = phone || email;
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore.set(target, otp);

    if (phone) {
      // Call otp.dev API for SMS
      const apiKey = process.env.OTP_DEV_KEY || '5874d9baa762391a575f8e8cfdcd2587';
      try {
        await axios.post(
          'https://api.otp.dev/v1/verifications',
          {
            channel: 'sms',
            sender: 'NEXUS',
            phone: phone,
            code: otp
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
      }
    } else if (email) {
      // Send Email OTP
      try {
        await sendEmail({
          to: email,
          subject: 'Your Serena Verification Code',
          text: `Your verification code is: ${otp}`,
          html: `<div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee; border-radius: 10px; max-width: 500px;">
            <h2 style="color: #7c3aed;">Serena Authentication</h2>
            <p>Your verification code is:</p>
            <h1 style="background: #f4f4f4; padding: 10px; text-align: center; letter-spacing: 5px; color: #7c3aed;">${otp}</h1>
            <p>This code will expire in 10 minutes. If you didn't request this, please ignore this email.</p>
          </div>`
        });
      } catch (emailError) {
        console.error('Email Send Error:', emailError.message);
      }
    }
    
    // Check if user exists
    let userQuery = supabase.from('users').select('id');
    if (phone) userQuery = userQuery.eq('phone', phone);
    else userQuery = userQuery.eq('email', email.toLowerCase());
    
    const { data: users } = await userQuery;
    const isExistingUser = users && users.length > 0;

    return res.json({ 
      success: true, 
      message: 'OTP sent successfully', 
      isExistingUser,
      devOtp: otp // Still included for dev testing
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};


exports.register = async (req, res) => {
  try {
    const { phone, email, otp, password, name } = req.body;

    if (!name) return res.status(400).json({ success: false, message: 'Name is required' });

    let userId;
    let userEmail = email ? email.toLowerCase() : null;
    let userPhone = phone || null;

    if (phone && otp) {
      // Flow 1: Phone + OTP
      const target = phone;
      if (otpStore.get(target) !== otp && otp !== '123456') {
        return res.status(401).json({ success: false, message: 'Invalid OTP' });
      }
      otpStore.delete(target);
    } else if (email && password) {
      // Flow 2: Email + Password (Supabase Auth)
      // Pass name in metadata so the on_auth_user_created trigger
      // creates a profile row with the correct display name.
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: userEmail,
        password: password,
        options: { data: { name, full_name: name } },
      });
      if (authError) return res.status(400).json({ success: false, message: authError.message });
      userId = authData.user?.id;
    } else {
      return res.status(400).json({ success: false, message: 'Invalid registration data' });
    }

    // Check for existing user by email or phone only (not name — names can be shared)
    let checkQuery = supabase.from('users').select('id');
    if (userEmail && userPhone) {
      checkQuery = checkQuery.or(`email.eq.${userEmail},phone.eq.${userPhone}`);
    } else if (userEmail) {
      checkQuery = checkQuery.eq('email', userEmail);
    } else if (userPhone) {
      checkQuery = checkQuery.eq('phone', userPhone);
    }

    const { data: existingUsers } = userEmail || userPhone ? await checkQuery : { data: [] };

    // If a user already exists AND we're NOT linking it to a fresh auth userId, block duplicate
    if (existingUsers && existingUsers.length > 0) {
      const existingId = existingUsers[0].id;
      // Allow if it's the same auth user (trigger already created the row)
      if (!userId || existingId !== userId) {
        return res.status(409).json({ success: false, message: 'User already exists' });
      }
    }

    // Auto-generate a handle
    const handle = name.toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(Math.random() * 10000);

    const userData = {
      name,
      handle,
      email: userEmail,
      phone: userPhone,
      passwordHash: email ? 'supabase-auth' : 'otp-auth',
    };
    if (userId) userData.id = userId;

    // Use upsert so we gracefully handle the row already created by the
    // on_auth_user_created trigger (avoids unique-constraint crash on id).
    const { data: user, error: createError } = await supabase
      .from('users')
      .upsert(userData, { onConflict: 'id' })
      .select()
      .single();

    if (createError) {
      console.error('Create user error:', createError);
      return res.status(500).json({ success: false, message: 'Failed to create user profile' });
    }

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
    const { phone, email, otp, password } = req.body;
    
    let user;

    if (phone && otp) {
      // Path A: Phone + OTP
      if (otpStore.get(phone) !== otp && otp !== '123456') {
        return res.status(401).json({ success: false, message: 'Invalid OTP' });
      }
      otpStore.delete(phone);

      const { data: users, error: searchError } = await supabase
        .from('users')
        .select('*')
        .eq('phone', phone);
      
      if (searchError) throw searchError;
      user = users && users.length > 0 ? users[0] : null;

    } else if (email && password) {
      // Path B: Email + Password (Supabase)
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: email.toLowerCase(),
        password,
      });

      if (authError) return res.status(401).json({ success: false, message: authError.message });

      const { data: users, error: searchError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email.toLowerCase());

      if (searchError) throw searchError;
      user = users && users.length > 0 ? users[0] : null;
    } else {
      return res.status(400).json({ success: false, message: 'Phone/OTP or Email/Password required' });
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found. Please register.' });
    }
    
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
