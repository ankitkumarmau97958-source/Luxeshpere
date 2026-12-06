const mongoose = require('mongoose');
const { slugify } = require('../utils/slugify');

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 50 },
    slug: { type: String, unique: true, index: true },
    image: { type: String, default: '' },
    color: { type: String, default: '#1a73e8' }
  },
  { timestamps: true }
);

categorySchema.pre('validate', function () {
  if (this.isModified('name') || !this.slug) this.slug = slugify(this.name);
});

module.exports = mongoose.model('Category', categorySchema);
