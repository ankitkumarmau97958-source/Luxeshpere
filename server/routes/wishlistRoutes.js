const router = require('express').Router();
const c = require('../controllers/wishlistController');
const { protect } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');

router.use(protect);
router.get('/', h(c.getWishlist));
router.post('/:productId', h(c.addToWishlist));
router.delete('/:productId', h(c.removeFromWishlist));

module.exports = router;
