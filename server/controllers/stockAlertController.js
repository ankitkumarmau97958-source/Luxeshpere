const mongoose = require('mongoose');
const Product = require('../models/Product');
const StockAlert = require('../models/StockAlert');
const { ApiError } = require('../middleware/errorMiddleware');

const findProduct = async (id) => {
  const p = mongoose.isValidObjectId(id) ? await Product.findById(id).select('countInStock') : null;
  if (!p) throw new ApiError(404, 'Product not found');
  return p;
};

// GET /api/products/:id/notify-me
exports.getAlert = async (req, res) => {
  const p = await findProduct(req.params.id);
  res.json({ success: true, subscribed: !!(await StockAlert.exists({ product: p._id, user: req.user._id })) });
};

// POST /api/products/:id/notify-me
exports.subscribe = async (req, res) => {
  const p = await findProduct(req.params.id);
  if (p.countInStock > 0) throw new ApiError(400, 'This product is in stock — you can order it now');
  const existing = await StockAlert.findOne({ product: p._id, user: req.user._id });
  if (existing) return res.json({ success: true, subscribed: true });
  await StockAlert.create({ product: p._id, user: req.user._id, email: req.user.email });
  res.status(201).json({ success: true, subscribed: true });
};

// DELETE /api/products/:id/notify-me
exports.unsubscribe = async (req, res) => {
  const p = await findProduct(req.params.id);
  await StockAlert.deleteOne({ product: p._id, user: req.user._id });
  res.json({ success: true, subscribed: false });
};
