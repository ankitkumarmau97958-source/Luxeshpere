const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { ApiError } = require('../middleware/errorMiddleware');
const { escapeRegex } = require('../utils/slugify');
const { notifyBackInStock } = require('../utils/stockAlerts');

const MAX_LIMIT = 100;
const isId = (v) => mongoose.isValidObjectId(v) && String(new mongoose.Types.ObjectId(v)) === String(v);

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { rating: -1, numReviews: -1 },
  popular: { sold: -1 },
  name: { name: 1 },
  discount: { discount: -1, sold: -1 }
};

// Fields an admin may set; rating/reviews/sold are computed by the system.
const EDITABLE = ['name', 'description', 'brand', 'category', 'price', 'discount', 'countInStock', 'images', 'isFeatured'];
const pickEditable = (body) => Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

// Lists and cards never show reviews or the long description, so they are not sent.
const LIST_FIELDS = '-reviews -description';

// .lean() returns plain objects (much cheaper than Mongoose documents) but skips the schema's virtuals,
// so add the ones the shop uses here. Keep in step with models/Product.js.
const withVirtuals = (p) => ({
  ...p,
  id: String(p._id),
  finalPrice: Math.round(p.price * (1 - (p.discount || 0) / 100)),
  inStock: p.countInStock > 0
});

const ensureCategory = async (id) => {
  if (id === undefined) return;
  if (!isId(id) || !(await Category.exists({ _id: id }))) throw new ApiError(400, 'Category does not exist');
};

// GET /api/products
exports.getProducts = async (req, res) => {
  const { search, category, minPrice, maxPrice, minRating, inStock, featured, onSale, sort = 'newest' } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(req.query.limit, 10) || 12));

  const filter = {};
  if (category) {
    if (isId(category)) filter.category = category;
    else {
      const cat = await Category.findOne({ slug: String(category) }).select('_id');
      filter.category = cat ? cat._id : null;
    }
  }
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }
  if (minRating) filter.rating = { $gte: Number(minRating) };
  if (inStock === 'true') filter.countInStock = { $gt: 0 };
  if (featured === 'true') filter.isFeatured = true;
  if (onSale === 'true') filter.discount = { $gt: 0 };

  // Search: whole words go through the text index (fast at any catalogue size); the name/brand regex
  // keeps results limited to those fields. Partial words ("pix" for Pixel) find nothing in the text
  // index, so only then do we fall back to a regex scan.
  let where = filter;
  let total;
  if (search) {
    const term = String(search).trim();
    const rx = new RegExp(escapeRegex(term), 'i');
    const byNameOrBrand = { $or: [{ name: rx }, { brand: rx }] };
    const words = term.replace(/["\-]/g, ' ').trim();
    if (words) {
      where = { ...filter, $text: { $search: words }, ...byNameOrBrand };
      total = await Product.countDocuments(where);
    }
    if (!total) where = { ...filter, ...byNameOrBrand };
  }

  const [products, count] = await Promise.all([
    Product.find(where)
      .select(LIST_FIELDS)
      .populate('category', 'name slug')
      .sort(SORTS[sort] || SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    total === undefined || total === 0 ? Product.countDocuments(where) : total
  ]);

  res.json({ success: true, products: products.map(withVirtuals), total: count, page, limit, totalPages: Math.ceil(count / limit) });
};

const findByIdOrSlug = (idOrSlug) =>
  isId(idOrSlug) ? Product.findById(idOrSlug) : Product.findOne({ slug: String(idOrSlug) });

// GET /api/products/:id  (id or slug)
exports.getProduct = async (req, res) => {
  const product = await findByIdOrSlug(req.params.id).populate('category', 'name slug').lean();
  if (!product) throw new ApiError(404, 'Product not found');
  product.reviews.sort((a, b) => b.createdAt - a.createdAt);
  const related = await Product.find({ category: product.category?._id, _id: { $ne: product._id } })
    .select(LIST_FIELDS)
    .sort({ rating: -1 })
    .limit(8)
    .lean();
  res.json({ success: true, product: withVirtuals(product), related: related.map(withVirtuals) });
};

exports.createProduct = async (req, res) => {
  const data = pickEditable(req.body);
  await ensureCategory(data.category);
  const product = await Product.create(data);
  res.status(201).json({ success: true, product });
};

exports.updateProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  const data = pickEditable(req.body);
  await ensureCategory(data.category);
  product.set(data);
  await product.save();
  if (product.countInStock > 0) await notifyBackInStock([product._id]);
  res.json({ success: true, product });
};

exports.deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  res.json({ success: true, message: 'Product deleted' });
};

exports.findByIdOrSlug = findByIdOrSlug;

// POST /api/products/:id/reviews  — one review per user; re-posting updates it.
exports.addReview = async (req, res) => {
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new ApiError(400, 'Rating must be a whole number from 1 to 5');
  if (!comment) throw new ApiError(400, 'Please write a comment');

  const product = await findByIdOrSlug(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');

  let review = product.reviews.find((r) => String(r.user) === String(req.user._id));
  const isNew = !review;
  if (review) {
    review.rating = rating;
    review.comment = comment;
  } else {
    product.reviews.push({ user: req.user._id, name: req.user.name, rating, comment });
    review = product.reviews[product.reviews.length - 1];
  }
  product.recalculateRating();
  await product.save();
  res.status(isNew ? 201 : 200).json({ success: true, review, rating: product.rating, numReviews: product.numReviews });
};

// DELETE /api/products/:id/reviews/:reviewId  — author or admin
exports.deleteReview = async (req, res) => {
  const product = await findByIdOrSlug(req.params.id);
  if (!product) throw new ApiError(404, 'Product not found');
  const review = product.reviews.id(req.params.reviewId);
  if (!review) throw new ApiError(404, 'Review not found');
  if (String(review.user) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'You can only delete your own review');
  }
  review.deleteOne();
  product.recalculateRating();
  await product.save();
  res.json({ success: true, rating: product.rating, numReviews: product.numReviews });
};

// GET /api/products/reviews/latest?limit=6  — newest 4★+ reviews, for the home page testimonials.
exports.getLatestReviews = async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 6, 1), 12);
  const reviews = await Product.aggregate([
    { $match: { 'reviews.rating': { $gte: 4 } } },
    { $unwind: '$reviews' },
    { $match: { 'reviews.rating': { $gte: 4 } } },
    { $sort: { 'reviews.createdAt': -1, 'reviews._id': -1 } },
    { $limit: limit },
    {
      $project: {
        _id: '$reviews._id',
        name: '$reviews.name',
        rating: '$reviews.rating',
        comment: '$reviews.comment',
        createdAt: '$reviews.createdAt',
        product: { name: '$name', slug: '$slug', image: { $arrayElemAt: ['$images', 0] } }
      }
    }
  ]);
  res.json({ success: true, reviews });
};
