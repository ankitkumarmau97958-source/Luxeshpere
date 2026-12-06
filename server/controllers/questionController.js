const mongoose = require('mongoose');
const Question = require('../models/Question');
const Product = require('../models/Product');
const { ApiError } = require('../middleware/errorMiddleware');

const findProduct = async (id) => {
  const product = mongoose.isValidObjectId(id) ? await Product.findById(id).select('_id') : null;
  if (!product) throw new ApiError(404, 'Product not found');
  return product;
};

// GET /api/products/:id/questions — answered ones for everyone, plus the viewer's own pending ones.
exports.getProductQuestions = async (req, res) => {
  const product = await findProduct(req.params.id);
  const or = [{ answer: { $ne: '' } }];
  if (req.user) or.push({ user: req.user._id });
  const questions = await Question.find({ product: product._id, $or: or }).sort({ createdAt: -1 }).limit(100);
  res.json({ success: true, questions });
};

// POST /api/products/:id/questions
exports.askQuestion = async (req, res) => {
  const product = await findProduct(req.params.id);
  const text = String(req.body.question || '').trim();
  if (text.length < 5 || text.length > 500) throw new ApiError(400, 'Questions must be 5 to 500 characters long');
  const question = await Question.create({ product: product._id, user: req.user._id, name: req.user.name, question: text });
  res.status(201).json({ success: true, question });
};

// GET /api/questions?status=unanswered|answered — admin
exports.getQuestions = async (req, res) => {
  const filter = {};
  if (req.query.status === 'unanswered') filter.answer = '';
  if (req.query.status === 'answered') filter.answer = { $ne: '' };
  const questions = await Question.find(filter).populate('product', 'name slug images').sort({ createdAt: -1 }).limit(200);
  res.json({ success: true, questions });
};

const findQuestion = async (id) => {
  const q = mongoose.isValidObjectId(id) ? await Question.findById(id) : null;
  if (!q) throw new ApiError(404, 'Question not found');
  return q;
};

// PUT /api/questions/:id/answer — admin
exports.answerQuestion = async (req, res) => {
  const q = await findQuestion(req.params.id);
  const answer = String(req.body.answer || '').trim();
  if (!answer) throw new ApiError(400, 'Please write an answer');
  if (answer.length > 2000) throw new ApiError(400, 'Answers can be at most 2000 characters');
  q.answer = answer;
  q.answeredAt = new Date();
  await q.save();
  res.json({ success: true, question: q });
};

// DELETE /api/questions/:id — admin or the asker
exports.deleteQuestion = async (req, res) => {
  const q = await findQuestion(req.params.id);
  if (String(q.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only delete your own questions');
  }
  await q.deleteOne();
  res.json({ success: true, message: 'Question deleted' });
};
