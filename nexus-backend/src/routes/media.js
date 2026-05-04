const express = require('express');
const router = express.Router();
const { uploadMedia, uploadMiddleware } = require('../controllers/mediaController');
const { protect } = require('../middleware/auth');

router.post('/upload', protect, uploadMiddleware, uploadMedia);

module.exports = router;
