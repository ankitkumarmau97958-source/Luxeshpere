import { describe, it, expect } from 'vitest';
import { cartReducer, cartTotals, initialCart } from '../utils/cart';

const phone = { _id: 'p1', name: 'Phone', slug: 'phone', finalPrice: 900, price: 1000, countInStock: 3, images: ['a.jpg'] };
const case_ = { _id: 'p2', name: 'Case', slug: 'case', finalPrice: 200, price: 200, countInStock: 10, images: [] };

describe('cart reducer', () => {
  it('adds a product and merges repeated adds', () => {
    let s = cartReducer(initialCart, { type: 'add', product: phone, quantity: 1 });
    s = cartReducer(s, { type: 'add', product: phone, quantity: 1 });
    expect(s.items).toHaveLength(1);
    expect(s.items[0]).toMatchObject({ _id: 'p1', name: 'Phone', price: 900, quantity: 2, stock: 3, image: 'a.jpg' });
  });

  it('never exceeds available stock', () => {
    const s = cartReducer(initialCart, { type: 'add', product: phone, quantity: 10 });
    expect(s.items[0].quantity).toBe(3);
  });

  it('ignores out-of-stock products', () => {
    const s = cartReducer(initialCart, { type: 'add', product: { ...phone, countInStock: 0 }, quantity: 1 });
    expect(s.items).toHaveLength(0);
  });

  it('updates quantity within 1..stock and removes items', () => {
    let s = cartReducer(initialCart, { type: 'add', product: phone, quantity: 1 });
    s = cartReducer(s, { type: 'setQty', id: 'p1', quantity: 99 });
    expect(s.items[0].quantity).toBe(3);
    s = cartReducer(s, { type: 'setQty', id: 'p1', quantity: 0 });
    expect(s.items[0].quantity).toBe(1);
    s = cartReducer(s, { type: 'remove', id: 'p1' });
    expect(s.items).toHaveLength(0);
  });

  it('clears the cart', () => {
    let s = cartReducer(initialCart, { type: 'add', product: case_, quantity: 2 });
    s = cartReducer(s, { type: 'clear' });
    expect(s.items).toEqual([]);
  });
});

describe('cart totals (must mirror the server pricing rules)', () => {
  it('adds ₹49 shipping under ₹999 and 5% tax', () => {
    const s = cartReducer(initialCart, { type: 'add', product: case_, quantity: 2 });
    expect(cartTotals(s.items)).toEqual({ count: 2, itemsTotal: 400, discount: 0, shippingFee: 49, tax: 20, totalAmount: 469 });
  });

  it('ships free from ₹999 and applies a coupon discount before tax', () => {
    const s = cartReducer(initialCart, { type: 'add', product: phone, quantity: 2 });
    expect(cartTotals(s.items, 100)).toEqual({ count: 2, itemsTotal: 1800, discount: 100, shippingFee: 0, tax: 85, totalAmount: 1785 });
  });

  it('charges nothing for an empty cart', () => {
    expect(cartTotals([]).totalAmount).toBe(0);
  });
});
