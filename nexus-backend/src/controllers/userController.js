const { supabase } = require('../config/supabase');
const { isUserOnline } = require('../utils/presence');

const toPublicJSON = (user) => {
  const obj = { ...user };
  delete obj.passwordHash;
  delete obj.fcmToken;
  return obj;
};

exports.searchUsers = async (req, res) => {
  try {
    const { q } = req.query;
    
    let query = supabase
      .from('users')
      .select('id, name, handle, avatar, bio, lastSeen, isOnline')
      .neq('id', req.user.id)
      .limit(50); // increased limit to show people

    if (q && q.length > 0) {
      query = query.or(`name.ilike.%${q}%,handle.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
    }

    const { data: users, error } = await query;

    if (error) throw error;

    const usersWithPresence = await Promise.all(
      (users || []).map(async (u) => {
        const online = await isUserOnline(u.id);
        return { ...u, isOnline: online };
      })
    );

    return res.json({ success: true, users: usersWithPresence });
  } catch (error) {
    console.error('Search error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getUserProfile = async (req, res) => {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('id, name, handle, avatar, bio, lastSeen, isOnline, email, phone')
      .eq('id', req.params.id)
      .single();

    if (error || !user) return res.status(404).json({ success: false, message: 'User not found' });

    const online = await isUserOnline(user.id);
    return res.json({ success: true, user: { ...user, isOnline: online } });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { name, handle, bio, avatar, email, phone } = req.body;
    const updates = {};
    if (name) updates.name = name;
    if (handle) updates.handle = handle.toLowerCase();
    if (bio !== undefined) updates.bio = bio;
    if (avatar) updates.avatar = avatar;
    if (email) updates.email = email.toLowerCase();
    if (phone) updates.phone = phone;

    const { data: user, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) throw error;
    return res.json({ success: true, user: toPublicJSON(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const { settings } = req.body;
    
    const { data: user, error } = await supabase
      .from('users')
      .update({ settings })
      .eq('id', req.user.id)
      .select()
      .single();

    if (error) throw error;
    return res.json({ success: true, user: toPublicJSON(user) });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.blockUser = async (req, res) => {
  return res.json({ success: true });
};

exports.unblockUser = async (req, res) => {
  return res.json({ success: true });
};

exports.getContacts = async (req, res) => {
  // Instead of only returning added contacts, let's just return all users for the "find people section" as requested.
  // The frontend calls API.CONTACTS. Let's return all users here.
  try {
    const { data: users, error } = await supabase
      .from('users')
      .select('id, name, handle, avatar, bio, lastSeen, isOnline')
      .neq('id', req.user.id)
      .limit(50);

    if (error) throw error;

    const contacts = await Promise.all(
      (users || []).map(async (c) => {
        const online = await isUserOnline(c.id);
        return { ...c, _id: c.id, isOnline: online };
      })
    );

    return res.json({ success: true, contacts });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
