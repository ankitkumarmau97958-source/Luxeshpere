import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiShoppingCart, FiTrash2 } from 'react-icons/fi';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { formatPrice } from '../utils/format';
import { FREE_SHIPPING_THRESHOLD } from '../utils/cart';
import Empty from '../components/Empty';
import ProductImage from '../components/ProductImage';
import CouponBox from '../components/CouponBox';

export default function Cart() {
  const { items, totals, setQty, remove } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => { document.title = 'Cart | LuxeSphere'; }, []);

  if (items.length === 0) {
    return (
      <div className="container">
        <Empty icon={FiShoppingCart} title="Your cart is empty">
          <p>Looks like you haven’t added anything yet.</p>
          <Link to="/shop" className="btn btn-primary">Start shopping</Link>
        </Empty>
      </div>
    );
  }

  const remaining = FREE_SHIPPING_THRESHOLD - (totals.itemsTotal - totals.discount); // free delivery is judged after the discount
  const checkout = () => (user ? navigate('/checkout') : navigate('/login', { state: { from: '/checkout' } }));

  return (
    <div className="container">
      <div className="cart-layout">
        <section className="card" aria-labelledby="cart-title">
          <h1 id="cart-title" style={{ fontSize: 24 }}>Shopping cart ({totals.count})</h1>
          {items.map((i) => (
            <div className="cart-item" key={i._id}>
              <Link to={`/product/${i.slug}`} tabIndex={-1} aria-hidden="true" style={{ width: 88, height: 88 }}>
                <ProductImage src={i.image} alt="" />
              </Link>
              <div>
                <h3><Link to={`/product/${i.slug}`}>{i.name}</Link></h3>
                <div className="price">{formatPrice(i.price)}</div>
                {i.quantity >= i.stock && <small className="stock-low">Max available quantity</small>}
              </div>
              <div className="row line-actions">
                <div className="qty" role="group" aria-label={`Quantity of ${i.name}`}>
                  <button type="button" onClick={() => setQty(i._id, i.quantity - 1)} disabled={i.quantity <= 1} aria-label={`Decrease quantity of ${i.name}`}>−</button>
                  <output aria-live="polite">{i.quantity}</output>
                  <button type="button" onClick={() => setQty(i._id, i.quantity + 1)} disabled={i.quantity >= i.stock} aria-label={`Increase quantity of ${i.name}`}>+</button>
                </div>
                <strong style={{ minWidth: 90, textAlign: 'right' }}>{formatPrice(i.price * i.quantity)}</strong>
                <button type="button" className="icon-btn danger" onClick={() => remove(i._id)} aria-label={`Remove ${i.name}`}><FiTrash2 /></button>
              </div>
            </div>
          ))}
        </section>

        <aside className="card summary" role="region" aria-label="Order summary">
          <h2 style={{ fontSize: 18 }}>Order summary</h2>
          {remaining > 0 ? (
            <>
              <p className="mb-0" style={{ fontSize: 14 }}>Add <strong>{formatPrice(remaining)}</strong> more for free delivery</p>
              <div className="free-ship-meter" aria-hidden="true"><div style={{ width: `${((totals.itemsTotal - totals.discount) / FREE_SHIPPING_THRESHOLD) * 100}%` }} /></div>
            </>
          ) : (
            <p className="text-success" style={{ fontSize: 14, fontWeight: 700 }}>🎉 You’ve unlocked free delivery</p>
          )}
          <CouponBox />
          <div className="summary-row"><span>Subtotal</span><span>{formatPrice(totals.itemsTotal)}</span></div>
          {totals.discount > 0 && <div className="summary-row text-success"><span>Coupon discount</span><span>−{formatPrice(totals.discount)}</span></div>}
          <div className="summary-row"><span>Shipping</span><span>{totals.shippingFee ? formatPrice(totals.shippingFee) : 'Free'}</span></div>
          <div className="summary-row"><span>GST (5%)</span><span>{formatPrice(totals.tax)}</span></div>
          <div className="summary-row total"><span>Total</span><span>{formatPrice(totals.totalAmount)}</span></div>
          <button type="button" className="btn btn-primary btn-block btn-lg mt-2" onClick={checkout}>Proceed to checkout</button>
          <Link to="/shop" className="btn btn-ghost btn-block mt-1">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
