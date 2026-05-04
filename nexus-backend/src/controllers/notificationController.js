const { supabase } = require('../config/supabase');

exports.getNotifications = async (req, res) => {
  try {
    const { data: notifications, error } = await supabase
      .from('notifications')
      .select('id, type, content, isRead, created_at, sender:users!notifications_sender_id_fkey(id, name, handle, avatar), chat_id')
      .eq('recipient_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    return res.json({ success: true, notifications: notifications || [] });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.markAllRead = async (req, res) => {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ isRead: true })
      .eq('recipient_id', req.user.id);

    if (error) throw error;
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.dismissNotification = async (req, res) => {
  try {
    const { error } = await supabase
      .from('notifications')
      .delete()
      .eq('id', req.params.id)
      .eq('recipient_id', req.user.id);

    if (error) throw error;
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
