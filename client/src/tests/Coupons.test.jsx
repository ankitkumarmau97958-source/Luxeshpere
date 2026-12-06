import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { StrictMode } from 'react';

vi.mock('../utils/api', () => {
  const api = { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() };
  return { default: api, errorMessage: (e, f) => e?.response?.data?.message || f || 'Error' };
});

import api from '../utils/api';
import Coupons from '../pages/admin/Coupons';
import Checkout from '../pages/Checkout';
import { ToastProvider } from '../context/ToastContext';
import { CartProvider } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';

const COUPON = { _id: 'c1', code: 'LUXE20', type: 'percent', value: 20, minOrder: 0, maxDiscount: 0, usageLimit: 0, usedCount: 0, isActive: true };

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

describe('Admin coupon form', () => {
  it('keeps focus in a field so multi-digit values can be typed (new coupon)', async () => {
    api.get.mockResolvedValue({ data: { coupons: [] } });
    render(<StrictMode><ToastProvider><MemoryRouter><Coupons /></MemoryRouter></ToastProvider></StrictMode>);
    await userEvent.click(await screen.findByRole('button', { name: /new coupon/i }));
    const value = screen.getByLabelText(/value \*/i);
    await userEvent.type(value, '25');
    expect(value).toHaveValue(25);
    expect(value).toHaveFocus();
    const code = screen.getByLabelText(/code \*/i);
    await userEvent.type(code, 'SAVE25');
    expect(code).toHaveValue('SAVE25');
  });

  it('keeps focus while editing an existing coupon', async () => {
    api.get.mockResolvedValue({ data: { coupons: [COUPON] } });
    render(<StrictMode><ToastProvider><MemoryRouter><Coupons /></MemoryRouter></ToastProvider></StrictMode>);
    await userEvent.click(await screen.findByRole('button', { name: /edit luxe20/i }));
    const min = screen.getByLabelText(/minimum order/i);
    await userEvent.clear(min);
    await userEvent.type(min, '1500');
    expect(min).toHaveValue(1500);
  });
});

const renderCheckout = () =>
  render(
    <StrictMode>
      <AuthContext.Provider value={{ user: { name: 'A', addresses: [{ _id: 'a1', fullName: 'A', phone: '9999999999', address: 'x', city: 'y', pincode: '110001', country: 'India', isDefault: true }] }, ready: true, setUser: () => {} }}>
        <ToastProvider>
          <CartProvider>
            <MemoryRouter><Checkout /></MemoryRouter>
          </CartProvider>
        </ToastProvider>
      </AuthContext.Provider>
    </StrictMode>
  );

describe('Checkout coupon', () => {
  it('applies the coupon discount to the total and the place-order button', async () => {
    localStorage.setItem('cart:guest', JSON.stringify({ items: [{ _id: 'p1', name: 'Phone', slug: 'phone', price: 10000, quantity: 1, stock: 5, image: '' }] }));
    api.post.mockResolvedValue({ data: { code: 'LUXE20', discount: 2000 } });
    renderCheckout();
    const summary = screen.getByRole('complementary', { name: /order summary/i });
    // 10000 + 5% GST = 10500 before the coupon
    expect(within(summary).getByText('₹10,500')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/have a coupon/i), 'luxe20');
    await userEvent.click(screen.getByRole('button', { name: /^apply$/i }));
    expect(await within(summary).findByText('−₹2,000')).toBeInTheDocument();
    // (10000 − 2000) + 5% GST = 8400
    expect(within(summary).getByText('₹8,400')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /place order · ₹8,400/i })).toBeInTheDocument();
  });

  it('sends the code to the server with the cart subtotal', async () => {
    localStorage.setItem('cart:guest', JSON.stringify({ items: [{ _id: 'p1', name: 'Phone', slug: 'phone', price: 10000, quantity: 2, stock: 5, image: '' }] }));
    api.post.mockResolvedValue({ data: { code: 'WELCOME10', discount: 2000 } });
    renderCheckout();
    await userEvent.type(screen.getByLabelText(/have a coupon/i), 'welcome10');
    await userEvent.click(screen.getByRole('button', { name: /^apply$/i }));
    expect(api.post).toHaveBeenCalledWith('/coupons/validate', { code: 'WELCOME10', subtotal: 20000 });
  });
});

import Cart from '../pages/Cart';

const renderCart = () =>
  render(
    <AuthContext.Provider value={{ user: { name: 'A' }, ready: true }}>
      <ToastProvider>
        <CartProvider>
          <MemoryRouter><Cart /></MemoryRouter>
        </CartProvider>
      </ToastProvider>
    </AuthContext.Provider>
  );

describe('Cart page coupon', () => {
  it('lets the shopper apply a coupon on the cart page and shows the discounted total', async () => {
    localStorage.setItem('cart:guest', JSON.stringify({ items: [{ _id: 'p1', name: 'Phone', slug: 'phone', price: 10000, quantity: 1, stock: 5, image: '' }] }));
    api.post.mockResolvedValue({ data: { code: 'LUXE20', discount: 2000 } });
    renderCart();
    const summary = screen.getByRole('region', { name: /order summary/i });
    await userEvent.type(within(summary).getByLabelText(/have a coupon/i), 'luxe20');
    await userEvent.click(within(summary).getByRole('button', { name: /^apply$/i }));
    expect(await within(summary).findByText('−₹2,000')).toBeInTheDocument();
    expect(within(summary).getByText('₹8,400')).toBeInTheDocument();
    expect(within(summary).getByText(/you save ₹2,000/i)).toBeInTheDocument();
  });

  it('keeps an applied coupon after a page reload', async () => {
    localStorage.setItem('cart:guest', JSON.stringify({ items: [{ _id: 'p1', name: 'Phone', slug: 'phone', price: 10000, quantity: 1, stock: 5, image: '' }] }));
    api.post.mockResolvedValue({ data: { code: 'LUXE20', discount: 2000 } });
    const first = renderCart();
    await userEvent.type(screen.getByLabelText(/have a coupon/i), 'luxe20');
    await userEvent.click(screen.getByRole('button', { name: /^apply$/i }));
    await screen.findByText('−₹2,000');
    first.unmount();
    renderCart();
    expect(await screen.findByText('−₹2,000')).toBeInTheDocument();
    expect(screen.getByText(/luxe20/i)).toBeInTheDocument();
  });

  it('shows why a coupon was rejected', async () => {
    localStorage.setItem('cart:guest', JSON.stringify({ items: [{ _id: 'p1', name: 'Phone', slug: 'phone', price: 1000, quantity: 1, stock: 5, image: '' }] }));
    api.post.mockRejectedValue({ response: { status: 400, data: { message: 'Add items worth ₹9,999 or more to use this coupon' } } });
    renderCart();
    await userEvent.type(screen.getByLabelText(/have a coupon/i), 'luxe20');
    await userEvent.click(screen.getByRole('button', { name: /^apply$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/9,999 or more/);
  });
});
