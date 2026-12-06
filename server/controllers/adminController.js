const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');

const LOW_STOCK = 5;
const MONTHS = 6;

// GET /api/admin/stats
exports.getStats = async (req, res) => {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (MONTHS - 1), 1));

  const [products, users, orders, revenueAgg, statusAgg, lowStock, topProducts, monthly, recentOrders] =
    await Promise.all([
      Product.countDocuments(),
      User.countDocuments(),
      Order.countDocuments(),
      Order.aggregate([{ $match: { status: { $nin: ['cancelled', 'returned'] } } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
      Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Product.find({ countInStock: { $lt: LOW_STOCK } }).select('name countInStock images').sort({ countInStock: 1 }).limit(10),
      Product.find({ sold: { $gt: 0 } }).select('name sold price images').sort({ sold: -1 }).limit(5),
      Order.aggregate([
        { $match: { createdAt: { $gte: start }, status: { $nin: ['cancelled', 'returned'] } } },
        {
          $group: {
            _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
            revenue: { $sum: '$totalAmount' },
            orders: { $sum: 1 }
          }
        }
      ]),
      Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(5)
    ]);

  const salesByMonth = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    const hit = monthly.find((m) => m._id.y === d.getUTCFullYear() && m._id.m === d.getUTCMonth() + 1);
    return {
      month: d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
      revenue: hit ? hit.revenue : 0,
      orders: hit ? hit.orders : 0
    };
  });

  res.json({
    success: true,
    totals: { products, users, orders, revenue: revenueAgg[0]?.total || 0 },
    ordersByStatus: Object.fromEntries(statusAgg.map((s) => [s._id, s.count])),
    lowStock,
    topProducts,
    salesByMonth,
    recentOrders
  });
};
