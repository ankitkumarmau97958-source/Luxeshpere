import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../utils/api', () => {
  const api = { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() };
  return { default: api, errorMessage: (e, f) => e?.response?.data?.message || f || 'Error' };
});

import api from '../utils/api';
import NotifyMe from '../components/NotifyMe';
import { ToastProvider } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';

const wrap = (user) =>
  render(
    <AuthContext.Provider value={{ user, ready: true }}>
      <ToastProvider><MemoryRouter><NotifyMe productId="p1" slug="watch" /></MemoryRouter></ToastProvider>
    </AuthContext.Provider>
  );

beforeEach(() => vi.clearAllMocks());

describe('<NotifyMe /> back-in-stock alert', () => {
  it('asks guests to sign in first', () => {
    wrap(null);
    expect(screen.getByRole('link', { name: /sign in to get notified/i })).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('subscribes and then lets the shopper cancel the alert', async () => {
    api.get.mockResolvedValue({ data: { subscribed: false } });
    api.post.mockResolvedValue({ data: { subscribed: true } });
    api.delete.mockResolvedValue({ data: { subscribed: false } });
    wrap({ id: 'u1', email: 'me@test.com' });
    await userEvent.click(await screen.findByRole('button', { name: /notify me when available/i }));
    expect(api.post).toHaveBeenCalledWith('/products/p1/notify-me');
    expect(await screen.findByText(/we’ll email me@test.com/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /cancel alert/i }));
    expect(api.delete).toHaveBeenCalledWith('/products/p1/notify-me');
    expect(await screen.findByRole('button', { name: /notify me when available/i })).toBeInTheDocument();
  });

  it('shows the existing subscription on load', async () => {
    api.get.mockResolvedValue({ data: { subscribed: true } });
    wrap({ id: 'u1', email: 'me@test.com' });
    expect(await screen.findByRole('button', { name: /cancel alert/i })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/products/p1/notify-me');
  });
});
