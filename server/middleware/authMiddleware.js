const jwt = require('jsonwebtoken');
const User = require('../models/User');

const readUser = async (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(header.slice(7), process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (user && (decoded.v || 0) !== (user.tokenVersion || 0)) return undefined; // signed out by a password reset
    return user;
  } catch {
    return undefined; // token present but invalid
  }
};

const protect = async (req, res, next) => {
  const user = await readUser(req);
  if (user === null) return res.status(401).json({ success: false, message: 'Not authorized, no token' });
  if (!user) return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
  if (!user.isActive) return res.status(403).json({ success: false, message: 'Your account has been disabled' });
  req.user = user;
  next();
};

// Attaches req.user when a valid token is sent, but never blocks the request.
const optionalAuth = async (req, res, next) => {
  const user = await readUser(req);
  if (user && user.isActive) req.user = user;
  next();
};

const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') return next();
  return res.status(403).json({ success: false, message: 'Admin access required' });
};

const generateToken = (id, v = 0) =>
  jwt.sign({ id, v },process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

module.exports = { protect, optionalAuth, adminOnly, generateToken };
