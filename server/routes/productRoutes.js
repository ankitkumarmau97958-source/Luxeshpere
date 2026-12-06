const router = require('express').Router();
const c = require('../controllers/productController');
const q = require('../controllers/questionController');
const alerts = require('../controllers/stockAlertController');
const { protect, optionalAuth, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');

router.get('/', h(c.getProducts));
router.get('/reviews/latest', h(c.getLatestReviews));
router.get('/:id', h(c.getProduct));
router.post('/', protect, adminOnly, h(c.createProduct));
router.post('/:id/reviews', protect, h(c.addReview));
router.delete('/:id/reviews/:reviewId', protect, h(c.deleteReview));
router.get('/:id/questions', optionalAuth, h(q.getProductQuestions));
router.post('/:id/questions', protect, h(q.askQuestion));
router.get('/:id/notify-me', protect, h(alerts.getAlert));
router.post('/:id/notify-me', protect, h(alerts.subscribe));
router.delete('/:id/notify-me', protect, h(alerts.unsubscribe));
router.put('/:id', protect, adminOnly, h(c.updateProduct));
router.delete('/:id', protect, adminOnly, h(c.deleteProduct));

module.exports = router;
