// Maps a demo image on cdn.dummyjson.com to the copy this app serves itself, e.g.
// https://cdn.dummyjson.com/product-images/womens-bags/blue-women's-handbag/1.webp
//   -> /img/products/womens-bags/blue-womens-handbag/1.webp
// Keep in step with client/src/utils/images.js (localImage).
const DEMO = /^https?:\/\/cdn\.dummyjson\.com\/product-images\/(.+)$/i;

const isRemoteDemoImage = (url) => typeof url === 'string' && DEMO.test(url);

const toLocalImage = (url) => {
  const m = typeof url === 'string' && DEMO.exec(url);
  if (!m) return url;
  return `/img/products/${m[1].toLowerCase().replace(/[^a-z0-9/._-]/g, '')}`;
};

module.exports = { isRemoteDemoImage, toLocalImage };
