// Pure cart logic (easy to test). Pricing rules mirror server/utils/pricing.js;
// the server recalculates everything at checkout, this is for display only.
export const FREE_SHIPPING_THRESHOLD = 999;
export const SHIPPING_FEE = 49;
export const TAX_RATE = 0.05;

export const initialCart = { items: [] };

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

export function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const p = action.product;
      const stock = p.countInStock ?? 0;
      if (stock <= 0) return state;
      const existing = state.items.find((i) => i._id === p._id);
      const quantity = clamp((existing?.quantity || 0) + (action.quantity || 1), 1, stock);
      const line = {
        _id: p._id,
        name: p.name,
        slug: p.slug,
        image: p.images?.[0] || '',
        price: p.finalPrice ?? p.price,
        stock,
        quantity
      };
      return existing
        ? { ...state, items: state.items.map((i) => (i._id === p._id ? line : i)) }
        : { ...state, items: [...state.items, line] };
    }
    case 'setQty':
      return {
        ...state,
        items: state.items.map((i) => (i._id === action.id ? { ...i, quantity: clamp(Math.floor(action.quantity) || 1, 1, i.stock) } : i))
      };
    case 'remove':
      return { ...state, items: state.items.filter((i) => i._id !== action.id) };
    case 'clear':
      return { ...state, items: [] };
    case 'replace':
      return { ...state, items: action.items };
    default:
      return state;
  }
}

// Combines two carts: same product -> quantities added, capped at its stock.
export function mergeCartItems(base, extra) {
  const out = base.map((i) => ({ ...i }));
  for (const e of extra) {
    const hit = out.find((i) => i._id === e._id);
    if (hit) hit.quantity = clamp(hit.quantity + e.quantity, 1, Math.max(hit.stock, e.stock));
    else out.push({ ...e });
  }
  return out;
}

export function cartTotals(items, discount = 0) {
  const count = items.reduce((s, i) => s + i.quantity, 0);
  const itemsTotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const d = Math.min(Math.round(discount), itemsTotal);
  const after = itemsTotal - d;
  const shippingFee = itemsTotal === 0 || after >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const tax = Math.round(after * TAX_RATE);
  return { count, itemsTotal, discount: d, shippingFee, tax, totalAmount: itemsTotal === 0 ? 0 : after + shippingFee + tax };
}
