import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../../utils/api';
import { formatPrice, formatDate } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

// Statuses an admin can set by hand ("returned" only happens by approving a return request).
export const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const FILTERS = [...STATUSES, 'returned'];

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const { notify } = useToast();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState(params.get('search') || '');
  const status = params.get('status') || '';
  const returnStatus = params.get('returnStatus') || '';
  const page = Number(params.get('page')) || 1;

  const load = () => {
    const q = new URLSearchParams({ page: String(page), limit: '15' });
    if (status) q.set('status', status);
    if (returnStatus) q.set('returnStatus', returnStatus);
    if (params.get('search')) q.set('search', params.get('search'));
    api.get(`/orders?${q}`).then((r) => setData(r.data)).catch((e) => notify(errorMessage(e), 'error'));
  };
  useEffect(() => { document.title = 'Orders | LuxeSphere Admin'; }, []);
  useEffect(() => { load(); }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const changeStatus = async (o, value) => {
    if (value === 'cancelled' && !window.confirm(`Cancel order ${o.orderNumber}? Stock will be restored.`)) return;
    try {
      await api.put(`/orders/${o._id}/status`, { status: value });
      notify(`Order marked as ${value}`);
      load();
    } catch (e) {
      notify(errorMessage(e), 'error');
    }
  };

  return (
    <>
      <div className="page-title"><h1>Orders {data && <span className="muted" style={{ fontSize: 16 }}>({data.total})</span>}</h1></div>
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Filter by status">
          {['', ...FILTERS].map((s) => {
            const on = !returnStatus && status === s;
            return (
              <button type="button" key={s || 'all'} className="chip" aria-pressed={on} style={on ? { background: 'var(--primary)', color: '#fff' } : undefined} onClick={() => set({ status: s, returnStatus: '' })}>
                {s || 'All'}
              </button>
            );
          })}
          <button type="button" className="chip" aria-pressed={returnStatus === 'requested'} style={returnStatus === 'requested' ? { background: 'var(--warning, #b45309)', color: '#fff' } : undefined} onClick={() => set({ status: '', returnStatus: 'requested' })}>
            Return requests
          </button>
        </div>
        <form role="search" className="row" onSubmit={(e) => { e.preventDefault(); set({ search: search.trim() }); }}>
          <label htmlFor="o-search" className="sr-only">Search by order number</label>
          <input id="o-search" className="input" placeholder="Order number…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button className="btn btn-outline">Search</button>
        </form>
      </div>
      {!data ? <Spinner /> : (
        <div className="table-wrapper">
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Date</th><th>Status</th></tr></thead>
            <tbody>
              {data.orders.length === 0 && <tr><td colSpan={7} className="muted">No orders found.</td></tr>}
              {data.orders.map((o) => {
                const locked = ['cancelled', 'delivered', 'returned'].includes(o.status);
                return (
                  <tr key={o._id}>
                    <td><Link to={`/admin/orders/${o._id}`}><strong>{o.orderNumber}</strong></Link></td>
                    <td>{o.user?.name || 'Deleted user'}<div className="muted" style={{ fontSize: 12 }}>{o.user?.email}</div></td>
                    <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                    <td><strong>{formatPrice(o.totalAmount)}</strong></td>
                    <td>{o.paymentMethod} {o.isPaid ? <span className="badge badge-delivered">Paid</span> : <span className="badge badge-pending">Due</span>}</td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td>
                      {o.returnRequest?.status === 'requested' && <span className="badge badge-pending" style={{ marginRight: 4 }}>Return requested</span>}
                      {locked ? <span className={`badge badge-${o.status}`}>{o.status}</span> : (
                        <>
                          <label htmlFor={`st-${o._id}`} className="sr-only">Status for {o.orderNumber}</label>
                          <select id={`st-${o._id}`} className="select" value={o.status} onChange={(e) => changeStatus(o, e.target.value)} style={{ minWidth: 130 }}>
                            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                          </select>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={page} totalPages={data.totalPages} onChange={(p) => set({ page: String(p) })} />}
    </>
  );
}
