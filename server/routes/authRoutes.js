const router = require('express').Router();
const c = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');

router.post('/register', h(c.register));
router.post('/login', h(c.login));
router.post('/google', h(c.googleLogin));
router.post('/forgot-password', h(c.forgotPassword));
router.post('/reset-password/:token', h(c.resetPassword));
router.get('/me', protect, h(c.getProfile));
router.put('/me', protect, h(c.updateProfile));
router.put('/password', protect, h(c.changePassword));
router.post('/addresses', protect, h(c.addAddress));
router.put('/addresses/:addressId', protect, h(c.updateAddress));
router.delete('/addresses/:addressId', protect, h(c.deleteAddress));

module.exports = router;
