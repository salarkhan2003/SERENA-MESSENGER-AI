const { supabase } = require('../config/supabase');

exports.getCalls = async (req, res) => {
  try {
    const { data: calls, error } = await supabase
      .from('calls')
      .select('id, type, status, startedAt, endedAt, caller:users!calls_caller_id_fkey(id, name, handle, avatar), chat_id')
      .or(`caller_id.eq.${req.user.id},chat_id.in.(select chat_id from chat_participants where user_id='${req.user.id}')`)
      .order('startedAt', { ascending: false })
      .limit(50);

    if (error) throw error;
    return res.json({ success: true, calls: calls || [] });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.createCall = async (req, res) => {
  try {
    const { type, chatId } = req.body;
    const { data: call, error } = await supabase
      .from('calls')
      .insert({
        caller_id: req.user.id,
        chat_id: chatId || null,
        type,
      })
      .select('id, type, status, startedAt, endedAt, caller:users!calls_caller_id_fkey(id, name, handle, avatar), chat_id')
      .single();

    if (error) throw error;
    return res.status(201).json({ success: true, call });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateCall = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, startedAt, endedAt } = req.body;
    const updates = { status };
    if (startedAt) updates.startedAt = startedAt;
    if (endedAt) updates.endedAt = endedAt;

    const { data: call, error } = await supabase
      .from('calls')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return res.json({ success: true, call });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
