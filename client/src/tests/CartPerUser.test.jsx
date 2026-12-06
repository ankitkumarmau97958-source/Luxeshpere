import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { CartProvider, useCart } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { mergeCartItems } from '../utils/cart';

vi.mock('../utils/api', () => ({ default: { post: vi.fn(), get: vi.fn() }, errorMessage: () => 'error' }));

const phone = { _id: 'p1', name: 'Phone', slug: 'phone', finalPrice: 900, price: 1000, countInStock: 5, images: [] };
let cart;
function Probe() { cart = useCart(); return <p>count {cart.count}</p>; }
const tree = (user) => (
  <AuthContext.Provider value={{ user, ready: true }}>
    <CartProvider><Probe /></CartProvider>
  </AuthContext.Provider>
);

describe('cart belongs to the signed-in account', () => {
  it('a newly created account does not inherit the previous account\'s cart', () => {
    const { rerender } = render(tree({ id: 'alice' }));
    act(() => cart.add(phone, 2));
    expect(screen.getByText('count 2')).toBeInTheDocument();

    rerender(tree(null)); // sign out
    expect(screen.getByText('count 0')).toBeInTheDocument();
    rerender(tree({ id: 'bob' })); // new account registers
    expect(screen.getByText('count 0')).toBeInTheDocument();

    rerender(tree(null));
    rerender(tree({ id: 'alice' })); // alice's cart is still hers
    expect(screen.getByText('count 2')).toBeInTheDocument();
  });

  it('items added as a guest move into the account you sign in to', () => {
    const { rerender } = render(tree(null));
    act(() => cart.add(phone, 1));
    rerender(tree({ id: 'carol' }));
    expect(screen.getByText('count 1')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cart:carol')).items).toHaveLength(1);
    expect(localStorage.getItem('cart:guest')).toBeNull();
  });

  it('discards the old shared browser-wide cart', () => {
    localStorage.setItem('cart', JSON.stringify({ items: [{ _id: 'x', name: 'Old', price: 1, quantity: 2, stock: 9 }] }));
    render(tree({ id: 'dave' }));
    expect(screen.getByText('count 0')).toBeInTheDocument();
    expect(localStorage.getItem('cart')).toBeNull();
  });

  it('mergeCartItems adds quantities and caps them at stock', () => {
    const a = [{ _id: 'p1', quantity: 2, stock: 3 }];
    const b = [{ _id: 'p1', quantity: 2, stock: 3 }, { _id: 'p2', quantity: 1, stock: 4 }];
    expect(mergeCartItems(a, b)).toEqual([{ _id: 'p1', quantity: 3, stock: 3 }, { _id: 'p2', quantity: 1, stock: 4 }]);
  });
});
