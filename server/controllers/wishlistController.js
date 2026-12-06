const Product = require('../models/Product');
const { ApiError } = require('../middleware/errorMiddleware');

const ids = (user) => user.wishlist.map(String);

// GET /api/wishlist
exports.getWishlist = async (req, res) => {
  const products = await Product.find({ _id: { $in: req.user.wishlist } })
    .select('-reviews')
    .populate('category', 'name slug');
  // Drop references to products that no longer exist.
  if (products.length !== req.user.wishlist.length) {
    req.user.wishlist = products.map((p) => p._id);
    await req.user.save();
  }
  res.json({ success: true, wishlist: products, ids: ids(req.user) });
};

// POST /api/wishlist/:productId
exports.addToWishlist = async (req, res) => {
  if (!(await Product.exists({ _id: req.params.productId }))) throw new ApiError(404, 'Product not found');
  if (!ids(req.user).includes(String(req.params.productId))) {
    req.user.wishlist.push(req.params.productId);
    await req.user.save();
  }
  res.json({ success: true, ids: ids(req.user) });
};

// DELETE /api/wishlist/:productId
exports.removeFromWishlist = async (req, res) => {
  req.user.wishlist = req.user.wishlist.filter((id) => String(id) !== String(req.params.productId));
  await req.user.save();
  res.json({ success: true, ids: ids(req.user) });
};
