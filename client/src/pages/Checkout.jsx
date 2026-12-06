import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FiLock } from 'react-icons/fi';
import api, { errorMessage } from '../utils/api';
import { formatPrice } from '../utils/format';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import AddressForm from '../components/AddressForm';
import ProductImage from '../components/ProductImage';
import CouponBox from '../components/CouponBox';

const PAYMENTS = [
  { value: 'COD', label: 'Cash on delivery', hint: 'Pay in cash when your order arrives.' },
  { value: 'UPI', label: 'UPI on delivery', hint: 'Scan & pay with any UPI app at your doorstep.' }
];

export default function Checkout() {
  const { user, setUser } = useAuth();
  const { items, totals, coupon, clear } = useCart();
  const { notify } = useToast();
  const navigate = useNavigate();
  const addresses = user?.addresses || [];
  const [addressId, setAddressId] = useState(() => (addresses.find((a) => a.isDefault) || addresses[0])?._id || '');
  const [adding, setAdding] = useState(addresses.length === 0);
  const [payment, setPayment] = useState('COD');
  const [error, setError] = useState('');
  const [placing, setPlacing] = useState(false);
  const [savingAddr, setSavingAddr] = useState(false);

  useEffect(() => { document.title = 'Checkout | LuxeSphere'; }, []);

  if (items.length === 0 && !placing) return <Navigate to="/cart" replace />;

  const saveAddress = async (addr) => {
    setSavingAddr(true);
    try {
      const { data } = await api.post('/auth/addresses', { ...addr, isDefault: addr.isDefault || addresses.length === 0 });
      setUser({ ...user, addresses: data.addresses });
      setAddressId(data.addresses[data.addresses.length - 1]._id);
      setAdding(false);
      notify('Address saved');
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const placeOrder = async () => {
    setError('');
    const shippingAddress = addresses.find((a) => a._id === addressId);
    if (!shippingAddress) return setError('Please choose or add a delivery address.');
    setPlacing(true);
    try {
      const { data } = await api.post('/orders', {
        items: items.map((i) => ({ product: i._id, quantity: i.quantity })),
        shippingAddress,
        paymentMethod: payment,
        couponCode: coupon?.code || ''
      });
      clear();
      navigate(`/account/orders/${data.order._id}?placed=1`, { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not place your order.'));
      setPlacing(false);
    }
  };

  return (
    <div className="container">
      <div className="checkout-layout">
        <div>
          <h1 style={{ fontSize: 26 }} className="mt-2">Checkout</h1>

          <section className="card" aria-labelledby="addr-title">
            <div className="row between"><h2 id="addr-title" style={{ fontSize: 18, margin: 0 }}>1. Delivery address</h2>
              {!adding && <button type="button" className="btn btn-outline btn-sm" onClick={() => setAdding(true)}>+ Add new</button>}
            </div>
            <div className="mt-2">
              {!adding && addresses.map((a) => (
                <label className="address-option" key={a._id}>
                  <input type="radio" name="address" checked={addressId === a._id} onChange={() => setAddressId(a._id)} />
                  <span>
                    <strong>{a.fullName}</strong> · {a.phone} {a.isDefault && <span className="badge badge-processing">Default</span>}<br />
                    <span className="muted">{a.address}, {a.city}{a.state ? `, ${a.state}` : ''} – {a.pincode}</span>
                  </span>
                </label>
              ))}
              {adding && (
                <AddressForm
                  initial={{ fullName: user?.name, phone: user?.phone }}
                  onSubmit={saveAddress}
                  onCancel={addresses.length ? () => setAdding(false) : undefined}
                  submitLabel="Save & use this address"
                  busy={savingAddr}
                />
              )}
            </div>
          </section>

          <section className="card" aria-labelledby="pay-title">
            <h2 id="pay-title" style={{ fontSize: 18 }}>2. Payment method</h2>
            {PAYMENTS.map((p) => (
              <label className="address-option" key={p.value}>
                <input type="radio" name="payment" checked={payment === p.value} onChange={() => setPayment(p.value)} />
                <span><strong>{p.label}</strong><br /><span className="muted">{p.hint}</span></span>
              </label>
            ))}
          </section>

          <section className="card" aria-labelledby="review-title">
            <h2 id="review-title" style={{ fontSize: 18 }}>3. Review items</h2>
            {items.map((i) => (
              <div className="row" key={i._id} style={{ padding: '8px 0' }}>
                <div style={{ width: 48, height: 48 }}><ProductImage src={i.image} alt="" className="thumb" /></div>
                <span className="grow">{i.name} <span className="muted">× {i.quantity}</span></span>
                <strong>{formatPrice(i.price * i.quantity)}</strong>
              </div>
            ))}
            <Link to="/cart" className="btn btn-ghost btn-sm mt-1">Edit cart</Link>
          </section>
        </div>

        <aside className="card summary mt-2" aria-label="Order summary">
          <h2 style={{ fontSize: 18 }}>Order summary</h2>
          <CouponBox />
          <div className="summary-row"><span>Items ({totals.count})</span><span>{formatPrice(totals.itemsTotal)}</span></div>
          {totals.discount > 0 && <div className="summary-row text-success"><span>Coupon discount</span><span>−{formatPrice(totals.discount)}</span></div>}
          <div className="summary-row"><span>Shipping</span><span>{totals.shippingFee ? formatPrice(totals.shippingFee) : 'Free'}</span></div>
          <div className="summary-row"><span>GST (5%)</span><span>{formatPrice(totals.tax)}</span></div>
          <div className="summary-row total"><span>Total</span><span>{formatPrice(totals.totalAmount)}</span></div>
          {error && <div className="error-text mt-1" role="alert">{error}</div>}
          <button type="button" className="btn btn-primary btn-block btn-lg mt-2" onClick={placeOrder} disabled={placing || adding}>
            <FiLock aria-hidden="true" /> {placing ? 'Placing order…' : `Place order · ${formatPrice(totals.totalAmount)}`}
          </button>
          <p className="muted center mt-1 mb-0" style={{ fontSize: 12 }}>Final prices and stock are confirmed when you place the order.</p>
        </aside>
      </div>
    </div>
  );
}
