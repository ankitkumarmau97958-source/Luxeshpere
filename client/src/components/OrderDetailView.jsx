import { FiPrinter } from 'react-icons/fi';
import logo from '../assets/logo.webp';
import { formatPrice, formatDate } from '../utils/format';
import OrderTimeline from './OrderTimeline';

const PAYMENT_LABEL = { COD: 'Cash on delivery', UPI: 'UPI on delivery', CARD: 'Card' };

// Shared by the customer order page and the admin order page. Prints as a clean invoice.
export default function OrderDetailView({ order, actions }) {
  const a = order.shippingAddress;
  const itemCount = order.items.reduce((s, i) => s + i.quantity, 0);
  const expected = new Date(new Date(order.createdAt).getTime() + 5 * 24 * 60 * 60 * 1000); // ~5 days
  return (
    <>
      <div className="page-title no-print">
        <div>
          <h1>Order {order.orderNumber}</h1>
          <p className="muted mb-0">Placed on {formatDate(order.createdAt, true)}</p>
        </div>
        <div className="row wrap">
          {actions}
          <button type="button" className="btn btn-outline" onClick={() => window.print()}><FiPrinter aria-hidden="true" /> Print invoice</button>
        </div>
      </div>

      <div className="card no-print">
        <div className="row between wrap">
          <h2 style={{ fontSize: 17, margin: 0 }}>Status</h2>
          <span className={`badge badge-${order.status}`}>{order.status}</span>
        </div>
        <OrderTimeline status={order.status} />
        {order.statusHistory?.length > 0 && (
          <p className="muted mb-0" style={{ fontSize: 13 }}>
            {order.statusHistory.map((h) => `${h.status} · ${formatDate(h.at, true)}`).join('  →  ')}
          </p>
        )}
      </div>

      <div className="card invoice mt-2">
        <div className="row between wrap" style={{ alignItems: 'flex-start' }}>
          <div className="row">
            <img src={logo} alt="" width={44} height={44} style={{ borderRadius: '50%' }} />
            <div><strong style={{ fontSize: 18 }}>LuxeSphere</strong><div style={{ fontSize: 13, color: '#4b5563' }}>Tax invoice</div></div>
          </div>
          <div style={{ fontSize: 13, textAlign: 'right' }}>
            <div><strong>Invoice:</strong> {order.orderNumber}</div>
            <div><strong>Date:</strong> {formatDate(order.createdAt)}</div>
            <div><strong>Payment:</strong> {order.paymentMethod} · {order.isPaid ? 'Paid' : 'Due on delivery'}</div>
          </div>
        </div>
        <div className="mt-2" style={{ fontSize: 14 }}>
          <strong>Deliver to</strong>
          <div>{a.fullName} · {a.phone}</div>
          <div>{a.address}, {a.city}{a.state ? `, ${a.state}` : ''} – {a.pincode}, {a.country}</div>
          {order.user?.email && <div style={{ color: '#4b5563' }}>{order.user.email}</div>}
        </div>
        <div className="table-wrapper mt-2" style={{ boxShadow: 'none' }}>
          <table className="table">
            <thead><tr><th>Item</th><th>Price</th><th>Qty</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
            <tbody>
              {order.items.map((i, n) => (
                <tr key={i.product}>
                  <td>
                    <div className="item-name">{n + 1}. {i.name}</div>
                    <div className="item-sub">Item ID: {String(i.product).slice(-8).toUpperCase()}</div>
                  </td>
                  <td>{formatPrice(i.price)}</td>
                  <td>{i.quantity}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatPrice(i.price * i.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="invoice-foot">
          <div className="invoice-info">
            <h3>Order details</h3>
            <dl>
              <dt>Order status</dt><dd style={{ textTransform: 'capitalize' }}>{order.status}</dd>
              <dt>Payment method</dt><dd>{PAYMENT_LABEL[order.paymentMethod] || order.paymentMethod}</dd>
              <dt>Payment status</dt>
              <dd><span className={`paid-stamp ${order.isPaid ? 'paid' : 'due'}`}>{order.isPaid ? `Paid${order.paidAt ? ` on ${formatDate(order.paidAt)}` : ''}` : `${formatPrice(order.totalAmount)} due on delivery`}</span></dd>
              <dt>Items</dt><dd>{itemCount} item{itemCount > 1 ? 's' : ''}</dd>
              {order.couponCode && (<><dt>Coupon used</dt><dd>{order.couponCode} (saved {formatPrice(order.discount)})</dd></>)}
              <dt>{order.deliveredAt ? 'Delivered on' : 'Expected delivery'}</dt>
              <dd>{order.status === 'cancelled' ? '—' : order.deliveredAt ? formatDate(order.deliveredAt) : `By ${formatDate(expected)}`}</dd>
            </dl>
            <p className="note">Thank you for shopping with LuxeSphere! Need help with this order? Email support@luxesphere.com with your invoice number. Prices include 5% GST as shown.</p>
          </div>
          <div className="invoice-totals">
            <div className="summary-row"><span>Items total</span><span>{formatPrice(order.itemsTotal)}</span></div>
            {order.discount > 0 && <div className="summary-row"><span>Discount ({order.couponCode})</span><span>−{formatPrice(order.discount)}</span></div>}
            <div className="summary-row"><span>Shipping</span><span>{order.shippingFee ? formatPrice(order.shippingFee) : 'Free'}</span></div>
            <div className="summary-row"><span>GST (5%)</span><span>{formatPrice(order.tax)}</span></div>
            <div className="summary-row total"><span>Grand total</span><span>{formatPrice(order.totalAmount)}</span></div>
          </div>
        </div>
      </div>
    </>
  );
}
