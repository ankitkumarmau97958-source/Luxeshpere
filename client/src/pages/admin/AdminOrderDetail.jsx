import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/Spinner';
import OrderDetailView from '../../components/OrderDetailView';
import { STATUSES } from './Orders';
import ReturnPanel from '../../components/ReturnPanel';

export default function AdminOrderDetail() {
  const { id } = useParams();
  const { notify } = useToast();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/orders/${id}`).then((r) => setOrder(r.data.order)).catch((e) => setError(errorMessage(e)));
  }, [id]);

  const change = async (status) => {
    if (status === 'cancelled' && !window.confirm('Cancel this order? Stock will be restored.')) return;
    try {
      const { data } = await api.put(`/orders/${id}/status`, { status });
      setOrder({ ...order, ...data.order, user: order.user });
      notify(`Order marked as ${status}`);
    } catch (e) {
      notify(errorMessage(e), 'error');
    }
  };

  if (error) return <div className="error-text" role="alert">{error}</div>;
  if (!order) return <Spinner />;
  const locked = ['cancelled', 'delivered', 'returned'].includes(order.status);

  return (
    <>
    <ReturnPanel admin order={order} onChange={(o) => setOrder({ ...order, ...o, user: order.user })} />
    <OrderDetailView
      order={order}
      actions={
        <>
          <Link to="/admin/orders" className="btn btn-ghost">← All orders</Link>
          {!locked && (
            <>
              <label htmlFor="detail-status" className="sr-only">Update status</label>
              <select id="detail-status" className="select" value={order.status} onChange={(e) => change(e.target.value)} style={{ width: 'auto' }}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </>
          )}
        </>
      }
    />
    </>
  );
}
