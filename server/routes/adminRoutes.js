const router = require('express').Router();
const c = require('../controllers/adminController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');
const { uploadSignature } = require('../utils/cloudinary');

router.get('/stats', protect, adminOnly, h(c.getStats));
// Signed, direct-to-Cloudinary image upload ({ configured: false } when Cloudinary is not set up).
router.get('/upload-signature', protect, adminOnly, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, ...uploadSignature() });
});

module.exports = router;
