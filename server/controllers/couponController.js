const Coupon = require('../models/Coupon');
const { ApiError } = require('../middleware/errorMiddleware');
const { couponDiscount } = require('../utils/pricing');

const FIELDS = ['code', 'type', 'value', 'minOrder', 'maxDiscount', 'expiresAt', 'usageLimit', 'isActive'];
const pick = (b) => Object.fromEntries(FIELDS.filter((k) => b[k] !== undefined && b[k] !== '').map((k) => [k, b[k]]));

// Throws an ApiError explaining why a coupon cannot be used; returns the coupon otherwise.
const findUsableCoupon = async (code, subtotal, session) => {
  const coupon = await Coupon.findOne({ code: String(code || '').toUpperCase().trim() }).session(session || null);
  if (!coupon) throw new ApiError(404, 'Coupon code not found');
  if (!coupon.isActive) throw new ApiError(400, 'This coupon is not active');
  if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new ApiError(400, 'This coupon has expired');
  if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) {
    throw new ApiError(400, 'This coupon has reached its usage limit');
  }
  if (subtotal < coupon.minOrder) {
    throw new ApiError(400, `Add items worth ₹${coupon.minOrder.toLocaleString('en-IN')} or more to use this coupon`);
  }
  return coupon;
};

exports.findUsableCoupon = findUsableCoupon;

// POST /api/coupons/validate  { code, subtotal }
exports.validateCoupon = async (req, res) => {
  const subtotal = Math.max(0, Number(req.body.subtotal) || 0);
  const coupon = await findUsableCoupon(req.body.code, subtotal);
  res.json({
    success: true,
    valid: true,
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    discount: couponDiscount(coupon, subtotal)
  });
};

exports.getCoupons = async (req, res) => {
  const coupons = await Coupon.find().sort({ createdAt: -1 });
  res.json({ success: true, coupons });
};

exports.createCoupon = async (req, res) => {
  const coupon = await Coupon.create(pick(req.body));
  res.status(201).json({ success: true, coupon });
};

exports.updateCoupon = async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  coupon.set(pick(req.body));
  await coupon.save();
  res.json({ success: true, coupon });
};

exports.deleteCoupon = async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) throw new ApiError(404, 'Coupon not found');
  res.json({ success: true, message: 'Coupon deleted' });
};
