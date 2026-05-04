const express = require('express');
const router = express.Router();
const { getStories, createStory, viewStory, replyToStory, deleteStory } = require('../controllers/storyController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', getStories);
router.post('/', createStory);
router.put('/:id/view', viewStory);
router.post('/:id/reply', replyToStory);
router.delete('/:id', deleteStory);

module.exports = router;
