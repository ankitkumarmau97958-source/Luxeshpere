// Moves the demo product images from cdn.dummyjson.com into this project, so the shop serves them
// from its own domain (no third-party CDN that ad blockers, ISPs or outages can take away).
//
//   node server/scripts/self-host-images.js --download   download images into client/public/img/products
//                                                        and rewrite server/seed/products.json
//   node server/scripts/self-host-images.js --db         rewrite image URLs stored in MongoDB (MONGO_URI)
//
// Both steps are safe to run more than once.
const fs = require('fs');
const path = require('path');
const { toLocalImage, isRemoteDemoImage } = require('../utils/localImages');

const ROOT = path.join(__dirname, '..', '..');
const SEED = path.join(ROOT, 'server', 'seed', 'products.json');
const PUBLIC = path.join(ROOT, 'client', 'public');

async function download() {
  const products = JSON.parse(fs.readFileSync(SEED, 'utf8'));
  const urls = [...new Set(products.flatMap((p) => p.images).filter(isRemoteDemoImage))];
  console.log(`${urls.length} images to fetch`);

  let done = 0;
  const queue = [...urls];
  const worker = async () => {
    while (queue.length) {
      const url = queue.shift();
      const file = path.join(PUBLIC, toLocalImage(url));
      if (!fs.existsSync(file)) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`${res.status} for ${url}`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      }
      done += 1;
      if (done % 25 === 0) console.log(`  ${done}/${urls.length}`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));

  for (const p of products) p.images = p.images.map(toLocalImage);
  fs.writeFileSync(SEED, `${JSON.stringify(products, null, 1)}\n`);
  console.log('Downloaded and rewrote server/seed/products.json');
}

async function updateDb() {
  require('dotenv').config({ path: path.join(ROOT, '.env'), quiet: true });
  const mongoose = require('mongoose');
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const fix = (v) => (typeof v === 'string' ? toLocalImage(v) : v);
  const counts = { products: 0, categories: 0, orders: 0 };

  for (const p of await db.collection('products').find({ images: { $regex: '^https?://cdn\\.dummyjson\\.com/' } }).toArray()) {
    await db.collection('products').updateOne({ _id: p._id }, { $set: { images: p.images.map(fix) } });
    counts.products += 1;
  }
  for (const c of await db.collection('categories').find({ image: { $regex: '^https?://cdn\\.dummyjson\\.com/' } }).toArray()) {
    await db.collection('categories').updateOne({ _id: c._id }, { $set: { image: fix(c.image) } });
    counts.categories += 1;
  }
  for (const o of await db.collection('orders').find({ 'items.image': { $regex: '^https?://cdn\\.dummyjson\\.com/' } }).toArray()) {
    await db.collection('orders').updateOne({ _id: o._id }, { $set: { items: o.items.map((i) => ({ ...i, image: fix(i.image) })) } });
    counts.orders += 1;
  }
  console.log(`Updated in ${db.databaseName}:`, counts);
  await mongoose.disconnect();
}

const run = process.argv.includes('--db') ? updateDb : process.argv.includes('--download') ? download : null;
if (!run) {
  console.log('Usage: node server/scripts/self-host-images.js --download | --db');
  process.exit(1);
}
run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
