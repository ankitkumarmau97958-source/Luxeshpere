const router = require('express').Router();
const c = require('../controllers/questionController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const { asyncHandler: h } = require('../middleware/errorMiddleware');

router.get('/', protect, adminOnly, h(c.getQuestions));
router.put('/:id/answer', protect, adminOnly, h(c.answerQuestion));
router.delete('/:id', protect, h(c.deleteQuestion));

module.exports = router;
