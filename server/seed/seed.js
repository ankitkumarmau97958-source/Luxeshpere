/* Seeds the database with an admin account, categories, demo products and coupons.
 *   npm run seed            -> adds catalogue only if the store is empty (safe to re-run)
 *   npm run seed -- --fresh -> wipes products, categories and coupons first (keeps users & orders)
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '..', '.env') });
const mongoose = require('mongoose');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const catalogue = require('./products.json');

const CATEGORY_META = {
  smartphones: { name: 'Smartphones', color: '#1a73e8' },
  laptops: { name: 'Laptops', color: '#7c3aed' },
  'mens-watches': { name: 'Watches', color: '#0f766e' },
  'womens-bags': { name: 'Bags', color: '#b45309' },
  fragrances: { name: 'Fragrances', color: '#be185d' },
  sunglasses: { name: 'Sunglasses', color: '#334155' },
  'mens-shirts': { name: 'Men', color: '#1d4ed8' },
  'womens-dresses': { name: 'Women', color: '#9d174d' },
  furniture: { name: 'Home & Furniture', color: '#065f46' },
  'kitchen-accessories': { name: 'Kitchen', color: '#9a3412' }
};

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const fresh = process.argv.includes('--fresh');

  const email = (process.env.ADMIN_EMAIL || 'admin@luxesphere.com').toLowerCase();
  let admin = await User.findOne({ email });
  if (!admin) {
    admin = await User.create({ name: 'Store Admin', email, password: process.env.ADMIN_PASSWORD || 'Admin@123', role: 'admin' });
    console.log(`Created admin: ${email}`);
  } else if (admin.role !== 'admin') {
    admin.role = 'admin';
    await admin.save();
    console.log(`Promoted existing user to admin: ${email}`);
  }

  if (fresh) {
    await Promise.all([Product.deleteMany({}), Category.deleteMany({}), Coupon.deleteMany({})]);
    console.log('Cleared products, categories and coupons');
  }

  if ((await Product.estimatedDocumentCount()) > 0) {
    console.log('Catalogue already present - skipping products (use --fresh to reset).');
  } else {
    const cats = {};
    for (const [key, meta] of Object.entries(CATEGORY_META)) {
      const first = catalogue.find((p) => p.category === key);
      cats[key] = await Category.findOneAndUpdate(
        { name: meta.name },
        { name: meta.name, color: meta.color, image: first ? first.images[0] : '' },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }
      );
      if (!cats[key].slug) await cats[key].save();
    }
    const docs = catalogue.map((p, i) => ({
      ...p,
      category: cats[p.category]._id,
      isFeatured: i % 5 === 0,
      sold: Math.floor(Math.random() * 40)
    }));
    for (const d of docs) await Product.create(d); // create() so slugs are generated
    console.log(`Inserted ${docs.length} products in ${Object.keys(cats).length} categories`);
  }

  const coupons = [
    { code: 'WELCOME10', type: 'percent', value: 10, maxDiscount: 1000 },
    { code: 'FLAT500', type: 'fixed', value: 500, minOrder: 4999 },
    { code: 'LUXE20', type: 'percent', value: 20, minOrder: 9999, maxDiscount: 5000 }
  ];
  for (const c of coupons) {
    await Coupon.updateOne({ code: c.code }, { $setOnInsert: c }, { upsert: true });
  }
  console.log(`Coupons ready: ${coupons.map((c) => c.code).join(', ')}`);

  await mongoose.disconnect();
  console.log('Seed complete.');
};

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
