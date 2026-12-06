const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { generateToken } = require('../middleware/authMiddleware');
const { ApiError } = require('../middleware/errorMiddleware');

const crypto = require('crypto');
const { sendMail, layout, button, escapeHtml, appUrl } = require('../utils/mailer');

const sendAuth = (res, user, status = 200) =>
  res.status(status).json({ success: true, token: generateToken(user._id, user.tokenVersion || 0), user: user.toPublic() });

const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

// POST /api/auth/forgot-password  { email }
// Always answers the same way so it can't be used to discover which emails have accounts.
exports.forgotPassword = async (req, res) => {
  const email = String(req.body.email || '').toLowerCase().trim();
  if (!email) throw new ApiError(400, 'Email is required');
  const user = await User.findOne({ email });
  if (user && user.isActive) {
    const token = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = hashToken(token);
    user.resetPasswordExpires = new Date(Date.now() + RESET_TTL_MS);
    await user.save();
    const link = `${appUrl()}/reset-password/${token}`;
    await sendMail({
      to: user.email,
      subject: 'Reset your password',
      html: layout(
        'Reset your password',
        `<p>Hi ${escapeHtml(user.name)},</p><p>We received a request to reset your LuxeSphere password. This link works once and expires in 1 hour.</p>${button(link, 'Reset password')}<p style="color:#4b5563;font-size:13px">If you didn't ask for this, you can ignore this email.</p>`
      )
    });
  }
  res.json({ success: true, message: 'If an account exists for that email, a reset link has been sent.' });
};

// POST /api/auth/reset-password/:token  { password }
exports.resetPassword = async (req, res) => {
  const { password } = req.body;
  if (!password || String(password).length < 6) throw new ApiError(400, 'Password must be at least 6 characters');
  const user = await User.findOne({
    resetPasswordToken: hashToken(req.params.token),
    resetPasswordExpires: { $gt: new Date() }
  }).select('+resetPasswordToken +resetPasswordExpires');
  if (!user || !user.isActive) throw new ApiError(400, 'This reset link is invalid or has expired');
  user.password = String(password);
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1; // sign out every existing session
  await user.save();
  sendAuth(res, user);
};

// POST /api/auth/register
exports.register = async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) throw new ApiError(400, 'Name, email and password are required');
  if (await User.exists({ email: String(email).toLowerCase().trim() })) {
    throw new ApiError(409, 'Email already registered');
  }
  // Role is never taken from the request: admins are created by the seed script or another admin.
  const user = await User.create({ name, email, password });
  sendAuth(res, user, 201);
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, 'Email and password are required');
  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  if (!user || !(await user.comparePassword(String(password)))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'Your account has been disabled');
  sendAuth(res, user);
};

// POST /api/auth/google  { credential }
exports.googleLogin = async (req, res) => {
  const { credential } = req.body;
  if (!process.env.GOOGLE_CLIENT_ID) throw new ApiError(501, 'Google sign-in is not configured');
  if (!credential) throw new ApiError(400, 'Missing Google credential');

  let payload;
  try {
    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await client.verifyIdToken({ idToken: credential, audience: process.env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Google sign-in failed');
  }
  const { sub: googleId, email, name, picture } = payload;
  let user = await User.findOne({ $or: [{ googleId }, { email }] });
  if (!user) {
    user = await User.create({ name, email, googleId, avatar: picture || '' });
  } else {
    if (!user.isActive) throw new ApiError(403, 'Your account has been disabled');
    if (!user.googleId) {
      user.googleId = googleId;
      if (!user.avatar) user.avatar = picture || '';
      await user.save();
    }
  }
  sendAuth(res, user);
};

// GET /api/auth/me
exports.getProfile = (req, res) => res.json({ success: true, user: req.user.toPublic() });

// PUT /api/auth/me  — only name, phone and avatar are self-editable.
exports.updateProfile = async (req, res) => {
  const { name, phone, avatar } = req.body;
  if (name !== undefined) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (typeof avatar === 'string') req.user.avatar = avatar;
  await req.user.save();
  res.json({ success: true, user: req.user.toPublic() });
};

// PUT /api/auth/password
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || String(newPassword).length < 6) {
    throw new ApiError(400, 'New password must be at least 6 characters');
  }
  const user = await User.findById(req.user._id).select('+password');
  // Google-only accounts have no password yet and may set one directly.
  if (user.password && !(await user.comparePassword(String(currentPassword || '')))) {
    throw new ApiError(400, 'Current password is incorrect');
  }
  user.password = newPassword;
  await user.save();
  res.json({ success: true, message: 'Password updated' });
};

// ---- Saved addresses ----
const ADDRESS_FIELDS = ['fullName', 'phone', 'address', 'city', 'state', 'pincode', 'country'];
const pick = (body) => Object.fromEntries(ADDRESS_FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

const setDefault = (user, id) => user.addresses.forEach((a) => (a.isDefault = String(a._id) === String(id)));

exports.addAddress = async (req, res) => {
  const user = req.user;
  user.addresses.push(pick(req.body));
  const added = user.addresses[user.addresses.length - 1];
  if (user.addresses.length === 1 || req.body.isDefault) setDefault(user, added._id);
  await user.save();
  res.status(201).json({ success: true, addresses: user.addresses });
};

exports.updateAddress = async (req, res) => {
  const user = req.user;
  const addr = user.addresses.id(req.params.addressId);
  if (!addr) throw new ApiError(404, 'Address not found');
  addr.set(pick(req.body));
  if (req.body.isDefault) setDefault(user, addr._id);
  await user.save();
  res.json({ success: true, addresses: user.addresses });
};

exports.deleteAddress = async (req, res) => {
  const user = req.user;
  const addr = user.addresses.id(req.params.addressId);
  if (!addr) throw new ApiError(404, 'Address not found');
  const wasDefault = addr.isDefault;
  addr.deleteOne();
  if (wasDefault && user.addresses.length) user.addresses[0].isDefault = true;
  await user.save();
  res.json({ success: true, addresses: user.addresses });
};
