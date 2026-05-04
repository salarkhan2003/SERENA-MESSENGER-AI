const express = require('express');
const router = express.Router();
const { sendOtp, register, login, getMe, updateFcmToken } = require('../controllers/authController');
const { protect } = require('../middleware/auth');

router.post('/send-otp', sendOtp);
router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.put('/fcm-token', protect, updateFcmToken);

module.exports = router;
