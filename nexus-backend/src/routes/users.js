const express = require('express');
const router = express.Router();
const {
  searchUsers, getUserProfile, updateProfile,
  updateSettings, blockUser, unblockUser, getContacts,
} = require('../controllers/userController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/search', searchUsers);
router.get('/contacts', getContacts);
router.get('/:id/profile', getUserProfile);
router.put('/profile', updateProfile);
router.put('/settings', updateSettings);
router.post('/:userId/block', blockUser);
router.delete('/:userId/block', unblockUser);

module.exports = router;
