const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    image: { type: String, default: '' },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 }
  },
  { _id: false }
);

const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'returned'];
const RETURN_WINDOW_DAYS = 7;

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    items: {
      type: [orderItemSchema],
      validate: [(v) => v.length > 0, 'Order must contain at least one item']
    },
    shippingAddress: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, default: '' },
      pincode: { type: String, required: true },
      country: { type: String, default: 'India' }
    },
    paymentMethod: { type: String, enum: ['COD', 'UPI', 'CARD'], default: 'COD' },
    isPaid: { type: Boolean, default: false },
    paidAt: Date,
    itemsTotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    couponCode: { type: String, default: '' },
    shippingFee: { type: Number, default: 0, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, enum: STATUSES, default: 'pending' },
    statusHistory: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
    deliveredAt: Date,
    returnRequest: {
      status: { type: String, enum: ['requested', 'approved', 'rejected'] },
      reason: { type: String, trim: true, maxlength: 500 },
      note: { type: String, trim: true, maxlength: 500, default: '' },
      requestedAt: Date,
      resolvedAt: Date,
      refundAmount: Number
    }
  },
  { timestamps: true }
);

orderSchema.pre('validate', function () {
  if (!this.orderNumber) {
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    this.orderNumber = `LS-${Date.now().toString(36).toUpperCase()}-${rand}`;
  }
});

orderSchema.statics.STATUSES = STATUSES;
orderSchema.statics.RETURN_WINDOW_DAYS = RETURN_WINDOW_DAYS;

module.exports = mongoose.model('Order', orderSchema);
