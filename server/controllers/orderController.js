const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { ApiError } = require('../middleware/errorMiddleware');
const { calculateTotals } = require('../utils/pricing');
const { findUsableCoupon } = require('./couponController');
const { escapeRegex } = require('../utils/slugify');
const { notifyBackInStock } = require('../utils/stockAlerts');

const ADDRESS_REQUIRED = ['fullName', 'phone', 'address', 'city', 'pincode'];

// Merge duplicate product lines and validate quantities.
const normaliseItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) throw new ApiError(400, 'Your cart is empty');
  const merged = new Map();
  for (const it of items) {
    const qty = Number(it && it.quantity);
    const id = String(it && (it.product || it._id || ''));
    if (!mongoose.isValidObjectId(id)) throw new ApiError(400, 'Invalid product in cart');
    if (!Number.isInteger(qty) || qty < 1 || qty > 100) throw new ApiError(400, 'Quantity must be a whole number from 1 to 100');
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  return [...merged.entries()].map(([product, quantity]) => ({ product, quantity }));
};

const restock = (items) =>
  Promise.all(
    items.map((i) => Product.updateOne({ _id: i.product }, { $inc: { countInStock: i.quantity, sold: -i.quantity } }))
  );

// POST /api/orders  — prices, totals and stock are decided here, never by the client.
exports.createOrder = async (req, res) => {
  const lines = normaliseItems(req.body.items);
  const addr = req.body.shippingAddress || {};
  const missing = ADDRESS_REQUIRED.filter((f) => !String(addr[f] || '').trim());
  if (missing.length) throw new ApiError(400, `Shipping address is missing: ${missing.join(', ')}`);

  const products = await Product.find({ _id: { $in: lines.map((l) => l.product) } });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const items = lines.map((l) => {
    const p = byId.get(l.product);
    if (!p) throw new ApiError(400, 'A product in your cart is no longer available');
    if (p.countInStock < l.quantity) {
      throw new ApiError(400, `Only ${p.countInStock} left in stock for "${p.name}"`);
    }
    return { product: p._id, name: p.name, image: p.images[0] || '', price: p.finalPrice, quantity: l.quantity };
  });

  const itemsTotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const coupon = req.body.couponCode ? await findUsableCoupon(req.body.couponCode, itemsTotal) : null;
  const totals = calculateTotals(itemsTotal, coupon);

  // Reserve stock atomically per item; undo everything if any item runs out meanwhile.
  const reserved = [];
  for (const item of items) {
    const r = await Product.updateOne(
      { _id: item.product, countInStock: { $gte: item.quantity } },
      { $inc: { countInStock: -item.quantity, sold: item.quantity } }
    );
    if (r.modifiedCount !== 1) {
      await restock(reserved);
      throw new ApiError(400, `"${item.name}" just went out of stock`);
    }
    reserved.push(item);
  }

  let couponClaimed = false;
  try {
    if (coupon) {
      const claim = await Coupon.updateOne(
        {
          _id: coupon._id,
          $or: [{ usageLimit: 0 }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }]
        },
        { $inc: { usedCount: 1 } }
      );
      if (claim.modifiedCount !== 1) throw new ApiError(400, 'This coupon has reached its usage limit');
      couponClaimed = true;
    }

    const order = await Order.create({
      user: req.user._id,
      items,
      shippingAddress: {
        fullName: addr.fullName,
        phone: addr.phone,
        address: addr.address,
        city: addr.city,
        state: addr.state || '',
        pincode: addr.pincode,
        country: addr.country || 'India'
      },
      paymentMethod: ['COD', 'UPI', 'CARD'].includes(req.body.paymentMethod) ? req.body.paymentMethod : 'COD',
      couponCode: coupon ? coupon.code : '',
      ...totals,
      statusHistory: [{ status: 'pending' }]
    });
    res.status(201).json({ success: true, order });
  } catch (err) {
    await restock(reserved);
    if (couponClaimed) await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: -1 } });
    throw err;
  }
};

// GET /api/orders/mine
exports.getMyOrders = async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, orders });
};

// GET /api/orders/:id  — owner or admin
exports.getOrder = async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) throw new ApiError(404, 'Order not found');
  if (String(order.user?._id) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'You do not have access to this order');
  }
  res.json({ success: true, order });
};

const applyStatus = async (order, status) => {
  if (order.status === 'cancelled') throw new ApiError(400, 'Cancelled orders cannot be changed');
  if (order.status === 'delivered') throw new ApiError(400, 'Delivered orders cannot be changed');
  if (status === 'cancelled') {
    await restock(order.items);
    await notifyBackInStock(order.items.map((i) => i.product));
  }
  order.status = status;
  order.statusHistory.push({ status });
  if (status === 'delivered') {
    order.deliveredAt = new Date();
    if (!order.isPaid) {
      order.isPaid = true;
      order.paidAt = new Date();
    }
  }
  await order.save();
  return order;
};

// PUT /api/orders/:id/cancel  — customer, only before shipping
exports.cancelMyOrder = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  if (!['pending', 'processing'].includes(order.status)) {
    throw new ApiError(400, `Order is already ${order.status} and can no longer be cancelled`);
  }
  await applyStatus(order, 'cancelled');
  res.json({ success: true, order });
};

// GET /api/orders  — admin, ?status=&search=&page=&limit=
exports.getOrders = async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  if (req.query.returnStatus) filter['returnRequest.status'] = String(req.query.returnStatus);
  if (req.query.search) filter.orderNumber = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter)
  ]);
  res.json({ success: true, orders, total, page, totalPages: Math.ceil(total / limit) });
};

// PUT /api/orders/:id/status  — admin
exports.updateOrderStatus = async (req, res) => {
  const { status } = req.body;
  if (!Order.STATUSES.includes(status)) throw new ApiError(400, 'Invalid order status');
  if (status === 'returned') throw new ApiError(400, 'Returns are handled through the return request');
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.status === status) return res.json({ success: true, order });
  await applyStatus(order, status);
  res.json({ success: true, order });
};

// POST /api/orders/:id/return  { reason } � customer, within the return window after delivery
exports.requestReturn = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new ApiError(404, 'Order not found');
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 5 || reason.length > 500) throw new ApiError(400, 'Please tell us why (5 to 500 characters)');
  if (order.returnRequest?.status) throw new ApiError(400, 'A return has already been requested for this order');
  if (order.status !== 'delivered') throw new ApiError(400, 'Only delivered orders can be returned');
  const days = Order.RETURN_WINDOW_DAYS;
  if (!order.deliveredAt || Date.now() - order.deliveredAt.getTime() > days * 86400000) {
    throw new ApiError(400, `Returns are only possible within ${days} days of delivery`);
  }
  order.returnRequest = { status: 'requested', reason, requestedAt: new Date() };
  await order.save();
  res.json({ success: true, order });
};

// PUT /api/orders/:id/return  { action: 'approve' | 'reject', note } � admin
exports.resolveReturn = async (req, res) => {
  const { action } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new ApiError(400, 'Action must be approve or reject');
  const order = await Order.findById(req.params.id);
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.returnRequest?.status !== 'requested') throw new ApiError(400, 'There is no pending return request for this order');
  const rr = order.returnRequest;
  rr.note = String(req.body.note || '').trim().slice(0, 500);
  rr.resolvedAt = new Date();
  if (action === 'approve') {
    rr.status = 'approved';
    rr.refundAmount = order.totalAmount;
    await restock(order.items);
    await notifyBackInStock(order.items.map((i) => i.product));
    order.status = 'returned';
    order.statusHistory.push({ status: 'returned' });
  } else {
    rr.status = 'rejected';
  }
  await order.save();
  res.json({ success: true, order });
};
