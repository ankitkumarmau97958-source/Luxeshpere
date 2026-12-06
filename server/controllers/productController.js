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
  if (search) {
    const rx = new RegExp(escapeRegex(String(search).trim()), 'i');
    filter.$or = [{ name: rx }, { brand: rx }];
  }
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

  const [products, total] = await Promise.all([
    Product.find(filter)
      .select('-reviews')
      .populate('category', 'name slug')
      .sort(SORTS[sort] || SORTS.newest)
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter)
  ]);

  res.json({ success: true, products, total, page, limit, totalPages: Math.ceil(total / limit) });
};

const findByIdOrSlug = (idOrSlug) =>
  isId(idOrSlug) ? Product.findById(idOrSlug) : Product.findOne({ slug: String(idOrSlug) });

// GET /api/products/:id  (id or slug)
exports.getProduct = async (req, res) => {
  const product = await findByIdOrSlug(req.params.id).populate('category', 'name slug');
  if (!product) throw new ApiError(404, 'Product not found');
  product.reviews.sort((a, b) => b.createdAt - a.createdAt);
  const related = await Product.find({ category: product.category?._id, _id: { $ne: product._id } })
    .select('-reviews')
    .sort({ rating: -1 })
    .limit(8);
  res.json({ success: true, product, related });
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
