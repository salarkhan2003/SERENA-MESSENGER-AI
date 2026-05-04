const express = require('express');
const router = express.Router();
const {
  getChats, createChat, getChatMessages, pinChat,
  muteChat, deleteChat, updateGroup, addGroupMembers, removeGroupMember,
} = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', getChats);
router.post('/', createChat);
router.get('/:id/messages', getChatMessages);
router.put('/:id/pin', pinChat);
router.put('/:id/mute', muteChat);
router.delete('/:id', deleteChat);
router.put('/:id/group', updateGroup);
router.post('/:id/members', addGroupMembers);
router.delete('/:id/members/:userId', removeGroupMember);

module.exports = router;
