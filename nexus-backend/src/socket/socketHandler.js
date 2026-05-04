const { verifyToken } = require('../utils/jwt');
const { supabase } = require('../config/supabase');
const { setUserOnline, setUserOffline, refreshPresence } = require('../utils/presence');
const { sendPushNotification } = require('../utils/pushNotification');

const connectedUsers = new Map(); // userId -> Set of socketIds

module.exports = (io) => {
  // Auth middleware for socket
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) return next(new Error('Authentication required'));
      const decoded = verifyToken(token);
      
      const { data: user, error } = await supabase
        .from('users')
        .select('id, name, handle, avatar, isOnline, lastSeen, fcmToken')
        .eq('id', decoded.id)
        .single();
        
      if (error || !user) return next(new Error('User not found'));
      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user.id;
    console.log(`Socket connected: ${userId}`);

    // Track connected sockets per user
    if (!connectedUsers.has(userId)) connectedUsers.set(userId, new Set());
    connectedUsers.get(userId).add(socket.id);

    // Mark online
    await setUserOnline(userId);
    await supabase.from('users').update({ isOnline: true }).eq('id', userId);
    socket.broadcast.emit('user_online', { userId });

    // Join all user's chat rooms
    const { data: chats } = await supabase.from('chat_participants').select('chat_id').eq('user_id', userId);
    (chats || []).forEach((chat) => socket.join(chat.chat_id.toString()));

    // ─── Heartbeat / presence refresh ───────────────────────────────────────
    socket.on('heartbeat', async () => {
      await refreshPresence(userId);
    });

    // ─── Messaging ──────────────────────────────────────────────────────────
    socket.on('join_room', ({ chatId }) => {
      socket.join(chatId);
    });

    socket.on('send_message', async (data) => {
      try {
        const { chatId, type, content, mediaUrl, mediaThumbnail, mediaSize,
          mediaName, mediaDuration, location, replyTo, mentions } = data;

        const mediaJson = mediaUrl ? [{ url: mediaUrl, type, thumbnail: mediaThumbnail, size: mediaSize, name: mediaName, duration: mediaDuration }] : [];

        const { data: message, error: msgError } = await supabase
          .from('messages')
          .insert({
            chat_id: chatId,
            sender_id: userId,
            text: content || '',
            media: mediaJson,
            readBy: [userId],
          })
          .select()
          .single();

        if (msgError) throw msgError;

        await supabase.from('chats').update({ lastMessage: message.id }).eq('id', chatId);

        const populated = {
          _id: message.id,
          text: message.text,
          media: message.media,
          reactions: message.reactions,
          readBy: message.readBy,
          createdAt: message.created_at,
          senderId: {
            _id: userId,
            name: socket.user.name,
            handle: socket.user.handle,
            avatar: socket.user.avatar
          }
        };

        // Emit to all in room
        io.to(chatId).emit('receive_message', populated);

        // Push notifications for offline users
        const { data: participants } = await supabase.from('chat_participants').select('user_id').eq('chat_id', chatId).neq('user_id', userId);
        
        if (participants) {
          for (const p of participants) {
            const participantId = p.user_id;
            const isConnected = connectedUsers.has(participantId) && connectedUsers.get(participantId).size > 0;

            if (!isConnected) {
              const { data: participant } = await supabase.from('users').select('fcmToken, settings').eq('id', participantId).single();
              if (participant?.fcmToken && participant.settings?.notifications !== false) {
                const notifBody = type === 'text' ? content : `📎 ${type}`;
                await sendPushNotification({
                  fcmToken: participant.fcmToken,
                  title: socket.user.name,
                  body: notifBody,
                  data: { chatId, senderId: userId, type: 'message' },
                });
              }
            }
          }
        }
      } catch (err) {
        console.error('send_message error:', err);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // ─── Typing ─────────────────────────────────────────────────────────────
    socket.on('typing_start', ({ chatId }) => {
      socket.to(chatId).emit('typing_start', { userId, chatId });
    });

    socket.on('typing_stop', ({ chatId }) => {
      socket.to(chatId).emit('typing_stop', { userId, chatId });
    });

    // ─── Read receipts ───────────────────────────────────────────────────────
    socket.on('message_read', async ({ chatId, messageIds }) => {
      // Simplistic implementation for demo
      socket.to(chatId).emit('message_read', { userId, chatId, messageIds });
    });

    // ─── Reactions ───────────────────────────────────────────────────────────
    socket.on('add_reaction', async ({ messageId, emoji, chatId }) => {
      try {
        const { data: message } = await supabase.from('messages').select('reactions').eq('id', messageId).single();
        if (!message) return;
        let reactions = message.reactions || [];
        const existingIdx = reactions.findIndex((r) => r.user === userId);
        if (existingIdx >= 0) {
          reactions[existingIdx].emoji = emoji;
        } else {
          reactions.push({ user: userId, emoji });
        }
        await supabase.from('messages').update({ reactions }).eq('id', messageId);
        io.to(chatId).emit('reaction_updated', { messageId, reactions });
      } catch (err) {
        console.error('add_reaction error:', err);
      }
    });

    // ─── Calls ───────────────────────────────────────────────────────────────
    socket.on('call_invite', async ({ targetUserId, callId, type }) => {
      const targetSockets = connectedUsers.get(targetUserId);
      if (targetSockets) {
        targetSockets.forEach((sid) => {
          io.to(sid).emit('call_invite', {
            callId,
            type,
            caller: {
              id: userId,
              name: socket.user.name,
              avatar: socket.user.avatar,
            },
          });
        });
      } else {
        const { data: target } = await supabase.from('users').select('fcmToken, settings').eq('id', targetUserId).single();
        if (target?.fcmToken) {
          await sendPushNotification({
            fcmToken: target.fcmToken,
            title: `${socket.user.name} is calling`,
            body: `Incoming ${type} call`,
            data: { callId, type, callerId: userId, notifType: 'call' },
          });
        }
      }
    });

    socket.on('call_accept', ({ callId, callerId }) => {
      const callerSockets = connectedUsers.get(callerId);
      if (callerSockets) {
        callerSockets.forEach((sid) => io.to(sid).emit('call_accept', { callId, accepterId: userId }));
      }
    });

    socket.on('call_reject', ({ callId, callerId }) => {
      const callerSockets = connectedUsers.get(callerId);
      if (callerSockets) {
        callerSockets.forEach((sid) => io.to(sid).emit('call_reject', { callId, rejecterId: userId }));
      }
    });

    socket.on('call_end', ({ callId, participants, duration }) => {
      participants?.forEach((pid) => {
        const sockets = connectedUsers.get(pid);
        if (sockets) {
          sockets.forEach((sid) => io.to(sid).emit('call_end', { callId }));
        }
      });
    });

    // WebRTC signaling
    socket.on('webrtc_offer', ({ targetUserId, offer, callId }) => {
      const targetSockets = connectedUsers.get(targetUserId);
      if (targetSockets) {
        targetSockets.forEach((sid) => io.to(sid).emit('webrtc_offer', { offer, callId, fromUserId: userId }));
      }
    });

    socket.on('webrtc_answer', ({ targetUserId, answer, callId }) => {
      const targetSockets = connectedUsers.get(targetUserId);
      if (targetSockets) {
        targetSockets.forEach((sid) => io.to(sid).emit('webrtc_answer', { answer, callId, fromUserId: userId }));
      }
    });

    socket.on('webrtc_ice_candidate', ({ targetUserId, candidate, callId }) => {
      const targetSockets = connectedUsers.get(targetUserId);
      if (targetSockets) {
        targetSockets.forEach((sid) => io.to(sid).emit('webrtc_ice_candidate', { candidate, callId, fromUserId: userId }));
      }
    });

    // ─── Disconnect ──────────────────────────────────────────────────────────
    socket.on('disconnect', async () => {
      const userSockets = connectedUsers.get(userId);
      if (userSockets) {
        userSockets.delete(socket.id);
        if (userSockets.size === 0) {
          connectedUsers.delete(userId);
          await setUserOffline(userId);
          await supabase.from('users').update({ isOnline: false, lastSeen: new Date() }).eq('id', userId);
          socket.broadcast.emit('user_offline', { userId, lastSeen: new Date() });
        }
      }
    });
  });
};
