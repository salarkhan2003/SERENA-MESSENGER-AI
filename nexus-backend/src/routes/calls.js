const express = require('express');
const router = express.Router();
const { getCalls, createCall, updateCall } = require('../controllers/callController');
const { protect } = require('../middleware/auth');

router.use(protect);
router.get('/', getCalls);
router.post('/', createCall);
router.put('/:id', updateCall);

module.exports = router;
