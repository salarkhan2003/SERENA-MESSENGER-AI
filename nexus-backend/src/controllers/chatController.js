const { supabase } = require('../config/supabase');
const { isUserOnline } = require('../utils/presence');

exports.getChats = async (req, res) => {
  try {
    const userId = req.user.id;
    
    // First, find all chats where the user is a participant
    const { data: chatIdsData, error: chatIdsError } = await supabase
      .from('chat_participants')
      .select('chat_id')
      .eq('user_id', userId);

    if (chatIdsError) throw chatIdsError;
    
    if (!chatIdsData || chatIdsData.length === 0) {
      return res.json({ success: true, chats: [] });
    }

    const chatIds = chatIdsData.map(c => c.chat_id);

    // Fetch the chats
    const { data: chatsData, error: chatsError } = await supabase
      .from('chats')
      .select(`
        id,
        isGroup,
        name,
        avatar,
        lastMessage,
        created_at
      `)
      .in('id', chatIds)
      .order('created_at', { ascending: false });

    if (chatsError) throw chatsError;

    // Fetch participants for each chat
    const { data: participantsData, error: participantsError } = await supabase
      .from('chat_participants')
      .select(`
        chat_id,
        role,
        user_id,
        users ( id, name, handle, avatar, lastSeen, isOnline )
      `)
      .in('chat_id', chatIds);

    if (participantsError) throw participantsError;

    // Fetch last messages
    const lastMessageIds = (chatsData || []).map(c => c.lastMessage).filter(Boolean);
    let messagesMap = {};
    if (lastMessageIds.length > 0) {
      const { data: messagesData } = await supabase
        .from('messages')
        .select('*')
        .in('id', lastMessageIds);
      
      (messagesData || []).forEach(m => {
        messagesMap[m.id] = m;
      });
    }

    const enriched = (chatsData || []).map(chat => {
      const pData = (participantsData || []).filter(p => p.chat_id === chat.id);
      const participants = pData.map(p => p.users);
      const admins = pData.filter(p => p.role === 'admin').map(p => p.user_id);
      
      // Simplify logic for demo, unread counts can be added later
      return {
        _id: chat.id,
        isGroup: chat.isGroup,
        groupName: chat.name,
        groupAvatar: chat.avatar,
        participants: participants.map(u => ({
          _id: u.id,
          name: u.name,
          handle: u.handle,
          avatar: u.avatar,
          lastSeen: u.lastSeen,
          isOnline: u.isOnline
        })),
        admins,
        lastMessage: messagesMap[chat.lastMessage] || null,
        unreadCount: 0,
        isPinned: false,
        isMuted: false,
        createdAt: chat.created_at,
        updatedAt: chat.created_at
      };
    });

    return res.json({ success: true, chats: enriched });
  } catch (error) {
    console.error('getChats error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.createChat = async (req, res) => {
  try {
    const { participantId, isGroup, groupName, groupAvatar, participantIds } = req.body;
    const userId = req.user.id;

    if (!isGroup) {
      // Check if DM exists
      const { data: myChats } = await supabase.from('chat_participants').select('chat_id').eq('user_id', userId);
      const { data: theirChats } = await supabase.from('chat_participants').select('chat_id').eq('user_id', participantId);
      
      let existingChatId = null;
      if (myChats && theirChats) {
        const myIds = myChats.map(c => c.chat_id);
        const theirIds = theirChats.map(c => c.chat_id);
        const commonIds = myIds.filter(id => theirIds.includes(id));
        
        if (commonIds.length > 0) {
          const { data: checkGroups } = await supabase.from('chats').select('id').in('id', commonIds).eq('isGroup', false);
          if (checkGroups && checkGroups.length > 0) {
            existingChatId = checkGroups[0].id;
          }
        }
      }

      if (existingChatId) {
        return res.json({ success: true, chat: { _id: existingChatId, isGroup: false } });
      }

      // Create DM
      const { data: chat, error: chatError } = await supabase.from('chats').insert({ isGroup: false }).select().single();
      if (chatError) throw chatError;

      await supabase.from('chat_participants').insert([
        { chat_id: chat.id, user_id: userId, role: 'member' },
        { chat_id: chat.id, user_id: participantId, role: 'member' }
      ]);

      return res.status(201).json({ success: true, chat: { _id: chat.id, isGroup: false } });
    }

    // Create Group
    const { data: chat, error: chatError } = await supabase.from('chats').insert({
      isGroup: true,
      name: groupName,
      avatar: groupAvatar
    }).select().single();

    if (chatError) throw chatError;

    const participantsToInsert = [
      { chat_id: chat.id, user_id: userId, role: 'admin' }
    ];
    
    (participantIds || []).forEach(pId => {
      participantsToInsert.push({ chat_id: chat.id, user_id: pId, role: 'member' });
    });

    await supabase.from('chat_participants').insert(participantsToInsert);

    return res.status(201).json({ success: true, chat: { _id: chat.id, isGroup: true, groupName: chat.name } });
  } catch (error) {
    console.error('createChat error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.getChatMessages = async (req, res) => {
  try {
    const { id } = req.params;
    const { page = 1, limit = 40 } = req.query;
    // Offset logic
    const skip = (page - 1) * limit;

    const { data: messages, error } = await supabase
      .from('messages')
      .select(`
        id,
        text,
        media,
        reactions,
        readBy,
        created_at,
        sender:users!messages_sender_id_fkey ( id, name, handle, avatar )
      `)
      .eq('chat_id', id)
      .order('created_at', { ascending: false })
      .range(skip, skip + limit - 1);

    if (error) throw error;

    const formattedMessages = (messages || []).map(m => ({
      _id: m.id,
      text: m.text,
      media: m.media,
      reactions: m.reactions,
      readBy: m.readBy,
      createdAt: m.created_at,
      senderId: m.sender ? {
        _id: m.sender.id,
        name: m.sender.name,
        handle: m.sender.handle,
        avatar: m.sender.avatar
      } : null
    }));

    return res.json({ success: true, messages: formattedMessages.reverse() });
  } catch (error) {
    console.error('getChatMessages error:', error);
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.pinChat = async (req, res) => {
  return res.json({ success: true, isPinned: true });
};

exports.muteChat = async (req, res) => {
  return res.json({ success: true, isMuted: true });
};

exports.deleteChat = async (req, res) => {
  try {
    const { id } = req.params;
    await supabase.from('chats').delete().eq('id', id);
    return res.json({ success: true });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.updateGroup = async (req, res) => {
  try {
    const { id } = req.params;
    const { groupName, groupAvatar } = req.body;
    
    const { data: chat, error } = await supabase
      .from('chats')
      .update({ name: groupName, avatar: groupAvatar })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return res.json({ success: true, chat });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.addGroupMembers = async (req, res) => {
  // Simplistic implementation for demo
  return res.json({ success: true });
};

exports.removeGroupMember = async (req, res) => {
  // Simplistic implementation for demo
  return res.json({ success: true });
};
