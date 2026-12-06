const mongoose = require('mongoose');

// "Email me when this is back in stock". Deleted once the email has been sent.
const stockAlertSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, required: true }
  },
  { timestamps: true }
);
stockAlertSchema.index({ product: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('StockAlert', stockAlertSchema);
