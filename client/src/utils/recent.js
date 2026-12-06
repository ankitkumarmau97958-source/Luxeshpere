// "Recently viewed" products, kept in the browser only (no account needed).
const KEY = 'recentlyViewed';
const MAX = 12;
const FIELDS = ['_id', 'slug', 'name', 'brand', 'images', 'price', 'finalPrice', 'discount', 'rating', 'numReviews', 'countInStock'];

export function getRecentlyViewed(excludeId) {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    if (!Array.isArray(list)) return [];
    return list.filter((p) => p && p._id && p._id !== excludeId);
  } catch {
    return [];
  }
}

export function addRecentlyViewed(product) {
  if (!product?._id) return;
  const slim = Object.fromEntries(FIELDS.filter((k) => product[k] !== undefined).map((k) => [k, k === 'images' ? product.images.slice(0, 1) : product[k]]));
  const next = [slim, ...getRecentlyViewed(product._id)].slice(0, MAX);
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage full or blocked */ }
}
