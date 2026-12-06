import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Login from '../pages/Login';
import { AuthContext } from '../context/AuthContext';

const renderAt = (ctx, state) =>
  render(
    <AuthContext.Provider value={{ ready: true, ...ctx }}>
      <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<p>home page</p>} />
          <Route path="/cart" element={<p>cart page</p>} />
          <Route path="/admin" element={<p>admin panel</p>} />
          <Route path="/admin/orders" element={<p>admin orders</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );

const fill = async () => {
  await userEvent.type(screen.getByLabelText(/email/i), 'admin@luxesphere.com');
  await userEvent.type(screen.getByLabelText(/^password/i), 'Admin@123');
  await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
};

describe('Login: admins land in the admin panel', () => {
  it('sends an admin to /admin after signing in', async () => {
    renderAt({ user: null, login: vi.fn().mockResolvedValue({ role: 'admin' }) });
    await fill();
    expect(await screen.findByText('admin panel')).toBeInTheDocument();
  });

  it('sends an admin to /admin even if they came from a store page', async () => {
    renderAt({ user: null, login: vi.fn().mockResolvedValue({ role: 'admin' }) }, { from: '/cart' });
    await fill();
    expect(await screen.findByText('admin panel')).toBeInTheDocument();
  });

  it('returns an admin to the admin page they were trying to open', async () => {
    renderAt({ user: null, login: vi.fn().mockResolvedValue({ role: 'admin' }) }, { from: '/admin/orders' });
    await fill();
    expect(await screen.findByText('admin orders')).toBeInTheDocument();
  });

  it('still returns customers to where they came from', async () => {
    renderAt({ user: null, login: vi.fn().mockResolvedValue({ role: 'user' }) }, { from: '/cart' });
    await fill();
    expect(await screen.findByText('cart page')).toBeInTheDocument();
  });
});

describe('Login: switching accounts', () => {
  it('does not silently redirect when someone is already signed in; offers to switch', async () => {
    const logout = vi.fn();
    renderAt({ user: { name: 'Ankit', email: 'ankit@x.com', role: 'user' }, logout, login: vi.fn() });
    expect(screen.getByText(/signed in as/i)).toHaveTextContent('ankit@x.com');
    await userEvent.click(screen.getByRole('button', { name: /sign out and use another account/i }));
    expect(logout).toHaveBeenCalled();
  });

  it('lets a signed-in admin jump straight to the admin panel', async () => {
    renderAt({ user: { name: 'Admin', email: 'admin@luxesphere.com', role: 'admin' }, logout: vi.fn(), login: vi.fn() });
    await userEvent.click(screen.getByRole('link', { name: /go to admin panel/i }));
    expect(screen.getByText('admin panel')).toBeInTheDocument();
  });
});
