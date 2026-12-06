import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Cart from '../pages/Cart';
import { CartProvider } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

const seedCart = (items) => localStorage.setItem('cart:guest', JSON.stringify({ items }));
const renderCart = () =>
  render(
    <AuthContext.Provider value={{ user: null, ready: true }}>
      <ToastProvider>
        <CartProvider>
          <MemoryRouter>
            <Cart />
          </MemoryRouter>
        </CartProvider>
      </ToastProvider>
    </AuthContext.Provider>
  );

describe('<Cart /> page', () => {
  it('shows an empty state with a link to keep shopping', () => {
    renderCart();
    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start shopping/i })).toHaveAttribute('href', '/shop');
  });

  it('lists items with totals and updates them when quantity changes', async () => {
    seedCart([{ _id: 'p1', name: 'Phone', slug: 'phone', price: 450, quantity: 1, stock: 5, image: '' }]);
    renderCart();
    const summary = screen.getByRole('region', { name: /order summary/i });
    expect(within(summary).getByText('₹450')).toBeInTheDocument(); // subtotal
    expect(within(summary).getByText('₹49')).toBeInTheDocument(); // shipping

    await userEvent.click(screen.getByRole('button', { name: /increase quantity of phone/i }));
    await userEvent.click(screen.getByRole('button', { name: /increase quantity of phone/i }));
    expect(within(summary).getByText('₹1,350')).toBeInTheDocument();
    expect(within(summary).getByText('Free')).toBeInTheDocument(); // shipping row
    expect(within(summary).getByText(/unlocked free delivery/i)).toBeInTheDocument();
  });

  it('removes an item', async () => {
    seedCart([{ _id: 'p1', name: 'Phone', slug: 'phone', price: 450, quantity: 1, stock: 5, image: '' }]);
    renderCart();
    await userEvent.click(screen.getByRole('button', { name: /remove phone/i }));
    expect(screen.getByText(/your cart is empty/i)).toBeInTheDocument();
  });
});
