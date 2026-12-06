import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../utils/api', () => {
  const api = { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() };
  return { default: api, errorMessage: (e, f) => e?.response?.data?.message || f || 'Error' };
});

import api from '../utils/api';
import ReturnPanel, { canRequestReturn } from '../components/ReturnPanel';
import OrderTimeline from '../components/OrderTimeline';
import AdminOrders from '../pages/admin/Orders';
import { ToastProvider } from '../context/ToastContext';

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const order = (extra = {}) => ({ _id: 'o1', orderNumber: 'LS-1', status: 'delivered', deliveredAt: daysAgo(1), totalAmount: 2100, ...extra });
const wrap = (ui) => render(<ToastProvider><MemoryRouter>{ui}</MemoryRouter></ToastProvider>);

beforeEach(() => { vi.clearAllMocks(); vi.spyOn(window, 'confirm').mockReturnValue(true); });

describe('canRequestReturn', () => {
  it('is true only for delivered orders within 7 days without an existing request', () => {
    expect(canRequestReturn(order())).toBe(true);
    expect(canRequestReturn(order({ deliveredAt: daysAgo(8) }))).toBe(false);
    expect(canRequestReturn(order({ status: 'shipped' }))).toBe(false);
    expect(canRequestReturn(order({ returnRequest: { status: 'requested' } }))).toBe(false);
  });
});

describe('<ReturnPanel /> for customers', () => {
  it('asks for a reason and sends the request', async () => {
    const onChange = vi.fn();
    api.post.mockResolvedValue({ data: { order: order({ returnRequest: { status: 'requested', reason: 'Too small' } }) } });
    wrap(<ReturnPanel order={order()} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /request a return/i }));
    await userEvent.click(screen.getByRole('button', { name: /submit return request/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/tell us why/i);
    await userEvent.type(screen.getByLabelText(/reason for return/i), 'Too small');
    await userEvent.click(screen.getByRole('button', { name: /submit return request/i }));
    expect(api.post).toHaveBeenCalledWith('/orders/o1/return', { reason: 'Too small' });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ returnRequest: expect.objectContaining({ status: 'requested' }) }));
  });

  it('shows the status of an existing request, and nothing when not eligible', () => {
    const { unmount } = wrap(<ReturnPanel order={order({ returnRequest: { status: 'rejected', reason: 'x', note: 'Item was used' } })} onChange={() => {}} />);
    expect(screen.getByText(/return rejected/i)).toBeInTheDocument();
    expect(screen.getByText(/item was used/i)).toBeInTheDocument();
    unmount();
    wrap(<ReturnPanel order={order({ status: 'shipped', deliveredAt: undefined })} onChange={() => {}} />);
    expect(screen.queryByRole('button', { name: /request a return/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/return (requested|approved|rejected)/i)).not.toBeInTheDocument();
  });
});

describe('<ReturnPanel admin />', () => {
  it('lets the admin approve with a note', async () => {
    const onChange = vi.fn();
    api.put.mockResolvedValue({ data: { order: order({ status: 'returned', returnRequest: { status: 'approved' } }) } });
    wrap(<ReturnPanel admin order={order({ returnRequest: { status: 'requested', reason: 'Broken' } })} onChange={onChange} />);
    expect(screen.getByText('Broken')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/note to customer/i), 'Pickup Monday');
    await userEvent.click(screen.getByRole('button', { name: /approve & refund/i }));
    expect(api.put).toHaveBeenCalledWith('/orders/o1/return', { action: 'approve', note: 'Pickup Monday' });
    expect(onChange).toHaveBeenCalled();
  });
});

describe('Returned orders elsewhere', () => {
  it('timeline says the order was returned', () => {
    render(<OrderTimeline status="returned" />);
    expect(screen.getByText(/this order was returned/i)).toBeInTheDocument();
  });

  it('admin orders list has a "Return requests" filter', async () => {
    api.get.mockResolvedValue({ data: { orders: [], total: 0, totalPages: 0 } });
    wrap(<AdminOrders />);
    await userEvent.click(await screen.findByRole('button', { name: /return requests/i }));
    expect(api.get).toHaveBeenLastCalledWith(expect.stringContaining('returnStatus=requested'));
  });
});
