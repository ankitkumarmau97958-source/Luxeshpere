const router = require('express').Router();
const c = require('../controllers/orderController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');

router.use(protect);
router.post('/', h(c.createOrder));
router.get('/mine', h(c.getMyOrders));
router.get('/', adminOnly, h(c.getOrders));
router.get('/:id', h(c.getOrder));
router.put('/:id/cancel', h(c.cancelMyOrder));
router.post('/:id/return', h(c.requestReturn));
router.put('/:id/return', adminOnly, h(c.resolveReturn));
router.put('/:id/status', adminOnly, h(c.updateOrderStatus));

module.exports = router;
