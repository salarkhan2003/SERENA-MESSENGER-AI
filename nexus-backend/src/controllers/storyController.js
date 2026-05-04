const { supabase } = require('../config/supabase');

exports.getStories = async (req, res) => {
  try {
    const { data: stories, error } = await supabase
      .from('stories')
      .select('id, mediaUrl, mediaType, caption, viewers, expires_at, created_at, author:users!stories_user_id_fkey(id, name, handle, avatar)')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    if (error) throw error;
    return res.json({ success: true, stories: stories || [] });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.createStory = async (req, res) => {
  try {
    const { type, mediaUrl, content, backgroundColor } = req.body;
    
    // expires at 24 hours from now
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const { data: story, error } = await supabase
      .from('stories')
      .insert({
        user_id: req.user.id,
        mediaType: type || 'image',
        mediaUrl: mediaUrl || null,
        caption: content || '',
        expires_at: expiresAt.toISOString(),
      })
      .select('id, mediaUrl, mediaType, caption, viewers, expires_at, created_at, author:users!stories_user_id_fkey(id, name, handle, avatar)')
      .single();

    if (error) throw error;
    return res.status(201).json({ success: true, story });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.viewStory = async (req, res) => {
  try {
    const { id } = req.params;
    
    const { data: story, error: fetchError } = await supabase
      .from('stories')
      .select('viewers, user_id')
      .eq('id', id)
      .single();

    if (fetchError || !story) return res.status(404).json({ success: false, message: 'Story not found' });

    let viewers = story.viewers || [];
    if (!viewers.includes(req.user.id)) {
      viewers.push(req.user.id);
      await supabase.from('stories').update({ viewers }).eq('id', id);
      
      // Add notification
      if (story.user_id !== req.user.id) {
        await supabase.from('notifications').insert({
          recipient_id: story.user_id,
          sender_id: req.user.id,
          type: 'story_view',
          content: 'viewed your story',
        });
      }
    }

    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.replyToStory = async (req, res) => {
  return res.json({ success: true });
};

exports.deleteStory = async (req, res) => {
  try {
    const { id } = req.params;
    await supabase.from('stories').delete().eq('id', id).eq('user_id', req.user.id);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};
