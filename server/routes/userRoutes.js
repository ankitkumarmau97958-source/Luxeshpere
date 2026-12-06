const router = require('express').Router();
const c = require('../controllers/userController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');

router.use(protect, adminOnly);
router.get('/', h(c.getUsers));
router.get('/:id', h(c.getUser));
router.put('/:id', h(c.updateUser));
router.delete('/:id', h(c.deleteUser));

module.exports = router;
