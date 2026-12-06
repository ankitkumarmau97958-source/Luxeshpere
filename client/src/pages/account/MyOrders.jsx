import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiPackage } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { formatPrice, formatDate } from '../../utils/format';
import Spinner from '../../components/Spinner';
import Empty from '../../components/Empty';
import ProductImage from '../../components/ProductImage';

export default function MyOrders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'My orders | LuxeSphere';
    api.get('/orders/mine').then((r) => setOrders(r.data.orders)).catch((e) => { setError(errorMessage(e)); setOrders([]); });
  }, []);

  if (!orders) return <Spinner />;
  return (
    <>
      <div className="page-title"><h1>My orders</h1></div>
      {error && <div className="error-text" role="alert">{error}</div>}
      {orders.length === 0 && !error && (
        <Empty icon={FiPackage} title="No orders yet">
          <p>When you place an order, it will show up here.</p>
          <Link to="/shop" className="btn btn-primary">Start shopping</Link>
        </Empty>
      )}
      {orders.map((o) => (
        <article className="card order-card" key={o._id}>
          <div className="row between wrap">
            <div>
              <strong>Order {o.orderNumber}</strong>
              <div className="muted" style={{ fontSize: 13 }}>Placed {formatDate(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} item(s)</div>
            </div>
            <span className={`badge badge-${o.status}`}>{o.status}</span>
          </div>
          <div className="order-items">
            {o.items.slice(0, 5).map((i) => (
              <div key={i.product} style={{ width: 56, height: 56 }} title={i.name}><ProductImage src={i.image} alt={i.name} className="thumb" style={{ width: 56, height: 56 }} /></div>
            ))}
          </div>
          <div className="row between wrap">
            <strong>{formatPrice(o.totalAmount)}</strong>
            <Link to={`/account/orders/${o._id}`} className="btn btn-outline btn-sm">View details</Link>
          </div>
        </article>
      ))}
    </>
  );
}
