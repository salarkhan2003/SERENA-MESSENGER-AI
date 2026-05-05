const jwt = require('jsonwebtoken');
const { supabase } = require('../config/supabase');

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }
    const token = authHeader.split(' ')[1];
    
    // Verify token using Supabase (this works for Supabase JWTs)
    let { data: authData, error: authError } = await supabase.auth.getUser(token);
    let userId = authData?.user?.id;
    
    if (authError || !userId) {
      // Fallback to local JWT if it's an old token (for dev transition)
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        userId = decoded.id;
      } catch (e) {
        return res.status(401).json({ success: false, message: 'Invalid token' });
      }
    }
    
    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, handle, email, phone, avatar, bio, lastSeen, isOnline, settings, created_at')
      .eq('id', userId)
      .single();

    if (error || !user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Authentication error' });
  }
};

module.exports = { protect };
