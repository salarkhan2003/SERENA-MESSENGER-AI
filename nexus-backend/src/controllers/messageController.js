const { supabase } = require('../config/supabase');
const { sendPushNotification } = require('../utils/pushNotification');

exports.sendMessage = async (req, res) => {
  try {
    const {
      chatId, type = 'text', content, mediaUrl, mediaThumbnail,
      mediaSize, mediaName, mediaDuration, location, replyTo, mentions,
    } = req.body;
    const userId = req.user.id;

    // Verify user is in chat
    const { data: participant, error: partError } = await supabase
      .from('chat_participants')
      .select('*')
      .eq('chat_id', chatId)
      .eq('user_id', userId)
      .single();

    if (partError || !participant) {
      return res.status(403).json({ success: false, message: 'Not a participant' });
    }

    // Insert message
    const mediaJson = [];
    if (mediaUrl) {
      mediaJson.push({ url: mediaUrl, type, thumbnail: mediaThumbnail, size: mediaSize, name: mediaName, duration: mediaDuration });
    }

    const { data: message, error: msgError } = await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        sender_id: userId,
        text: content,
        media: mediaJson,
        readBy: [userId],
      })
      .select()
      .single();

    if (msgError) throw msgError;

    // Update chat lastMessage
    await supabase.from('chats').update({ lastMessage: message.id }).eq('id', chatId);

    // Fetch sender info for response
    const { data: senderInfo } = await supabase.from('users').select('id, name, handle, avatar').eq('id', userId).single();
    
    const formattedMessage = {
      _id: message.id,
      text: message.text,
      media: message.media,
      reactions: message.reactions,
      readBy: message.readBy,
      createdAt: message.created_at,
      senderId: {
        _id: senderInfo.id,
        name: senderInfo.name,
        handle: senderInfo.handle,
        avatar: senderInfo.avatar
      }
    };

    // Send push notifications (simplistic implementation for now)
    const { data: participants } = await supabase.from('chat_participants').select('user_id').eq('chat_id', chatId).neq('user_id', userId);
    
    if (participants && participants.length > 0) {
      const pIds = participants.map(p => p.user_id);
      const { data: usersInfo } = await supabase.from('users').select('id, fcmToken, settings').in('id', pIds);
      
      if (usersInfo) {
        for (const u of usersInfo) {
          if (!u.fcmToken) continue;
          
          const notifBody = type === 'text' ? content : `📎 ${type}`;
          await sendPushNotification({
            fcmToken: u.fcmToken,
            title: senderInfo.name,
            body: notifBody,
            data: { chatId: chatId.toString(), senderId: userId.toString(), type: 'message' },
          });
        }
      }
    }

    return res.status(201).json({ success: true, message: formattedMessage });
  } catch (error) {
    console.error('sendMessage error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.deleteMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { forEveryone } = req.body;
    
    if (forEveryone) {
      await supabase.from('messages').update({ text: 'This message was deleted', media: [] }).eq('id', id).eq('sender_id', req.user.id);
    } else {
      // In a real app we'd track deleted_for array, omitting for simplicity
    }
    
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.addReaction = async (req, res) => {
  try {
    const { id } = req.params;
    const { emoji } = req.body;
    const userId = req.user.id;

    const { data: message } = await supabase.from('messages').select('reactions').eq('id', id).single();
    if (!message) return res.status(404).json({ success: false, message: 'Not found' });

    let reactions = message.reactions || [];
    const existingIdx = reactions.findIndex(r => r.user === userId);
    
    if (existingIdx >= 0) {
      reactions[existingIdx].emoji = emoji;
    } else {
      reactions.push({ user: userId, emoji });
    }

    await supabase.from('messages').update({ reactions }).eq('id', id);

    return res.json({ success: true, reactions });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.markRead = async (req, res) => {
  // Simplistic implementation
  return res.json({ success: true });
};
