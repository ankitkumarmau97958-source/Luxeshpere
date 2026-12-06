import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import api from '../utils/api';
import { cartReducer, cartTotals, initialCart, mergeCartItems } from '../utils/cart';
import { AuthContext } from './AuthContext';

const CartContext = createContext(null);

// Each account has its own saved cart; visitors who are not signed in share the guest cart.
// (Before, one browser-wide "cart" key was used, so a new account inherited the previous
// person's items. That legacy key is discarded.)
export const cartKey = (userId) => (userId ? `cart:${userId}` : 'cart:guest');

const load = (key) => {
  localStorage.removeItem('cart');
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return saved && Array.isArray(saved.items) ? saved : initialCart;
  } catch {
    return initialCart;
  }
};

const loadCoupon = () => {
  try {
    const c = JSON.parse(localStorage.getItem('coupon'));
    return c && typeof c.code === 'string' && Number(c.discount) >= 0 ? c : null;
  } catch {
    return null;
  }
};

export function CartProvider({ children }) {
  const { user } = useContext(AuthContext);
  const owner = user?.id || null;
  const ownerRef = useRef(owner);
  const [state, dispatch] = useReducer(cartReducer, cartKey(owner), load);
  const [coupon, setCoupon] = useState(loadCoupon); // { code, discount }

  useEffect(() => { localStorage.setItem(cartKey(ownerRef.current), JSON.stringify(state)); }, [state]);

  // Signing in, out or switching account swaps in that account's cart. Items added as a
  // guest move into the account you sign in to (e.g. sign in at checkout).
  useEffect(() => {
    const prev = ownerRef.current;
    if (prev === owner) return;
    ownerRef.current = owner;
    let items = load(cartKey(owner)).items;
    if (owner && !prev) {
      items = mergeCartItems(items, load(cartKey(null)).items);
      localStorage.removeItem(cartKey(null));
    }
    dispatch({ type: 'replace', items });
    setCoupon(null);
  }, [owner]);
  useEffect(() => {
    if (coupon) localStorage.setItem('coupon', JSON.stringify(coupon));
    else localStorage.removeItem('coupon');
  }, [coupon]);

  const totalsNoCoupon = cartTotals(state.items);

  // Re-check the coupon whenever the cart total changes (minimum order, % discount).
  useEffect(() => {
    if (!coupon) return;
    if (state.items.length === 0) { setCoupon(null); return; }
    api.post('/coupons/validate', { code: coupon.code, subtotal: totalsNoCoupon.itemsTotal })
      .then((r) => setCoupon({ code: r.data.code, discount: r.data.discount }))
      // Drop it only when the server says it no longer applies (e.g. below the minimum
      // order); a network blip should not silently remove the shopper's discount.
      .catch((err) => { if (err?.response?.status >= 400 && err.response.status < 500) setCoupon(null); });
  }, [totalsNoCoupon.itemsTotal]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyCoupon = useCallback(async (code) => {
    const { data } = await api.post('/coupons/validate', { code, subtotal: cartTotals(state.items).itemsTotal });
    setCoupon({ code: data.code, discount: data.discount });
  }, [state.items]);

  const value = useMemo(() => ({
    items: state.items,
    count: totalsNoCoupon.count,
    totals: cartTotals(state.items, coupon?.discount || 0),
    coupon,
    add: (product, quantity = 1) => dispatch({ type: 'add', product, quantity }),
    setQty: (id, quantity) => dispatch({ type: 'setQty', id, quantity }),
    remove: (id) => dispatch({ type: 'remove', id }),
    clear: () => { dispatch({ type: 'clear' }); setCoupon(null); },
    applyCoupon,
    removeCoupon: () => setCoupon(null)
  }), [state.items, coupon, totalsNoCoupon.count, applyCoupon]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
