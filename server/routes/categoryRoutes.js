const router = require('express').Router();
const c = require('../controllers/categoryController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');
const { cached } = require('../utils/cache');

router.get('/', cached(300), h(c.getCategories));
router.post('/', protect, adminOnly, h(c.createCategory));
router.put('/:id', protect, adminOnly, h(c.updateCategory));
router.delete('/:id', protect, adminOnly, h(c.deleteCategory));

module.exports = router;
