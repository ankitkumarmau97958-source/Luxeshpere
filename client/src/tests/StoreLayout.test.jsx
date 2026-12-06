import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import StoreLayout from '../components/StoreLayout';
import { AuthContext } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';
import { WishlistProvider } from '../context/WishlistContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../utils/api', () => ({
  default: { get: vi.fn().mockResolvedValue({ data: { categories: [], ids: [] } }), post: vi.fn() },
  errorMessage: () => 'error'
}));

describe('<StoreLayout />', () => {
  // Regression: newer Chrome returns a Promise from window.scrollTo(); an effect written as
  // `useEffect(() => window.scrollTo(0, 0))` handed that Promise to React as a "cleanup"
  // and crashed the whole page with "destroy is not a function" (blank screen).
  it('renders and survives navigation when scrollTo returns a Promise', () => {
    window.scrollTo = vi.fn(() => Promise.resolve());
    const { unmount } = render(
      <ThemeProvider><ToastProvider>
        <AuthContext.Provider value={{ user: null, ready: true }}>
          <MemoryRouter initialEntries={['/']}>
            <CartProvider><WishlistProvider>
              <Routes><Route element={<StoreLayout />}><Route index element={<p>home content</p>} /></Route></Routes>
            </WishlistProvider></CartProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider></ThemeProvider>
    );
    expect(screen.getByText('home content')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /luxesphere home/i })).toBeInTheDocument();
    expect(() => unmount()).not.toThrow();
  });
});

describe('<StoreLayout /> admin shortcut', () => {
  const renderAs = (user) =>
    render(
      <ThemeProvider><ToastProvider>
        <AuthContext.Provider value={{ user, ready: true, logout: vi.fn() }}>
          <MemoryRouter initialEntries={['/']}>
            <CartProvider><WishlistProvider>
              <Routes><Route element={<StoreLayout />}><Route index element={<p>home</p>} /></Route></Routes>
            </WishlistProvider></CartProvider>
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider></ThemeProvider>
    );

  it('shows a visible "Admin panel" link in the header for admins', () => {
    renderAs({ id: '1', name: 'Admin', email: 'a@x.com', role: 'admin' });
    expect(screen.getByRole('link', { name: /admin panel/i })).toHaveAttribute('href', '/admin');
  });

  it('does not show it to customers', () => {
    renderAs({ id: '2', name: 'Ankit', email: 'b@x.com', role: 'user' });
    expect(screen.queryByRole('link', { name: /admin panel/i })).not.toBeInTheDocument();
  });
});
