const Category = require('../models/Category');
const Product = require('../models/Product');
const { ApiError } = require('../middleware/errorMiddleware');

const pick = ({ name, image, color }) => Object.fromEntries(Object.entries({ name, image, color }).filter(([, v]) => v !== undefined));

// GET /api/categories  (public, with product counts)
exports.getCategories = async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ name: 1 }).lean(),
    Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }])
  ]);
  const byId = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  res.json({
    success: true,
    categories: categories.map((c) => ({ ...c, productCount: byId[String(c._id)] || 0 }))
  });
};

exports.createCategory = async (req, res) => {
  const category = await Category.create(pick(req.body));
  res.status(201).json({ success: true, category });
};

exports.updateCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');
  category.set(pick(req.body));
  await category.save();
  res.json({ success: true, category });
};

exports.deleteCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, 'Category not found');
  const inUse = await Product.countDocuments({ category: category._id });
  if (inUse) throw new ApiError(400, `Cannot delete: ${inUse} product(s) still use this category`);
  await category.deleteOne();
  res.json({ success: true, message: 'Category deleted' });
};
