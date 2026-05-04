const express = require('express');
const router = express.Router();
const { sendMessage, deleteMessage, addReaction, markRead } = require('../controllers/messageController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.post('/', sendMessage);
router.delete('/:id', deleteMessage);
router.post('/:id/react', addReaction);
router.put('/chat/:chatId/read', markRead);

module.exports = router;
