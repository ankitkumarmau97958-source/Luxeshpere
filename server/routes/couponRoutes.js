const router = require('express').Router();
const c = require('../controllers/couponController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');

router.post('/validate', h(c.validateCoupon)); // public: the order itself still requires login
router.get('/', protect, adminOnly, h(c.getCoupons));
router.post('/', protect, adminOnly, h(c.createCoupon));
router.put('/:id', protect, adminOnly, h(c.updateCoupon));
router.delete('/:id', protect, adminOnly, h(c.deleteCoupon));

module.exports = router;
