const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    question: { type: String, required: true, trim: true, minlength: 5, maxlength: 500 },
    answer: { type: String, default: '', trim: true, maxlength: 2000 },
    answeredAt: Date
  },
  { timestamps: true }
);

module.exports = mongoose.model('Question', questionSchema);
