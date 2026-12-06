const User = require('../models/User');
const { ApiError } = require('../middleware/errorMiddleware');
const { escapeRegex } = require('../utils/slugify');

// GET /api/users  ?search=&page=&limit=
exports.getUsers = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).select('-wishlist -addresses').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter)
  ]);
  res.json({ success: true, users, total, page, totalPages: Math.ceil(total / limit) });
};

exports.getUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, user });
};

// PUT /api/users/:id  { role, isActive }
exports.updateUser = async (req, res) => {
  const { role, isActive } = req.body;
  const isSelf = String(req.params.id) === String(req.user._id);
  if (isSelf && role !== undefined && role !== 'admin') throw new ApiError(400, 'You cannot remove your own admin role');
  if (isSelf && isActive === false) throw new ApiError(400, 'You cannot disable your own account');

  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (role !== undefined) user.role = role;
  if (isActive !== undefined) user.isActive = Boolean(isActive);
  await user.save();
  res.json({ success: true, user });
};

exports.deleteUser = async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw new ApiError(400, 'You cannot delete your own account');
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  res.json({ success: true, message: 'User deleted' });
};
