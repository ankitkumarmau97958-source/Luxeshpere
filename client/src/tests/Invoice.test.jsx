import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import OrderDetailView from '../components/OrderDetailView';

const order = {
  orderNumber: 'LS-TEST-1', createdAt: '2026-12-05T10:00:00Z', status: 'pending', paymentMethod: 'UPI', isPaid: false,
  shippingAddress: { fullName: 'Ankit', phone: '9999999999', address: '1 Road', city: 'Pune', pincode: '411001', country: 'India' },
  items: [{ product: '64b0000000000000000000aa', name: 'Carbon Steel Wok', price: 2371, quantity: 2 }],
  itemsTotal: 4742, discount: 0, shippingFee: 0, tax: 237, totalAmount: 4979, statusHistory: []
};

describe('<OrderDetailView /> invoice', () => {
  it('shows item rows, an order-details panel and the totals side by side', () => {
    const { container } = render(<OrderDetailView order={order} />);
    const invoice = container.querySelector('.invoice');
    expect(invoice).toBeInTheDocument();
    expect(within(invoice).getByText('1. Carbon Steel Wok')).toBeInTheDocument();
    expect(within(invoice).getByText('₹4,742', { selector: 'td' })).toBeInTheDocument();
    expect(within(invoice).getByText('UPI on delivery')).toBeInTheDocument();
    expect(within(invoice).getByText('₹4,979 due on delivery')).toBeInTheDocument();
    expect(within(invoice).getByText('2 items')).toBeInTheDocument();
    expect(within(invoice).getByText(/expected delivery/i)).toBeInTheDocument();
    expect(container.querySelector('.invoice-foot .invoice-info')).toBeInTheDocument();
    expect(container.querySelector('.invoice-foot .invoice-totals')).toHaveTextContent('Grand total₹4,979');
  });

  it('shows paid date once delivered', () => {
    render(<OrderDetailView order={{ ...order, status: 'delivered', isPaid: true, paidAt: '2026-12-08T10:00:00Z', deliveredAt: '2026-12-08T10:00:00Z' }} />);
    expect(screen.getByText('Paid on 8 Dec 2026')).toBeInTheDocument();
    expect(screen.getByText('Delivered on')).toBeInTheDocument();
  });
});
