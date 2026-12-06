import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { FiCheckCircle } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/Spinner';
import OrderDetailView from '../../components/OrderDetailView';
import ReturnPanel from '../../components/ReturnPanel';

export default function OrderDetail() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { notify } = useToast();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get(`/orders/${id}`).then((r) => { setOrder(r.data.order); document.title = `Order ${r.data.order.orderNumber} | LuxeSphere`; }).catch((e) => setError(errorMessage(e)));
  }, [id]);

  const cancel = async () => {
    if (!window.confirm('Cancel this order? This cannot be undone.')) return;
    setBusy(true);
    try {
      const { data } = await api.put(`/orders/${id}/cancel`);
      setOrder({ ...order, ...data.order });
      notify('Order cancelled');
    } catch (e) {
      notify(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="error-text" role="alert">{error}</div>;
  if (!order) return <Spinner />;

  return (
    <>
      {params.get('placed') && (
        <div className="alert-success no-print" role="status" style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 15 }}>
          <FiCheckCircle size={22} aria-hidden="true" />
          <span><strong>Thank you! Your order has been placed.</strong> We'll keep you updated here as it ships.</span>
        </div>
      )}
      <OrderDetailView
        order={order}
        actions={
          <>
            <Link to="/account/orders" className="btn btn-ghost">← All orders</Link>
            {['pending', 'processing'].includes(order.status) && (
              <button type="button" className="btn btn-danger" onClick={cancel} disabled={busy}>{busy ? 'Cancelling…' : 'Cancel order'}</button>
            )}
          </>
        }
      />
      <ReturnPanel order={order} onChange={(o) => setOrder({ ...order, ...o })} />
    </>
  );
}
