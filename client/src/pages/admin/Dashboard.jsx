import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaBoxOpen, FaUsers, FaRupeeSign } from 'react-icons/fa';
import { MdShoppingCart, MdTrendingUp, MdWarning } from 'react-icons/md';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { errorMessage } from '../../utils/api';
import { formatPrice, formatDate } from '../../utils/format';
import { useTheme } from '../../context/ThemeContext';
import Spinner from '../../components/Spinner';
import ProductImage from '../../components/ProductImage';

// Same gradient stat cards as the original LuxeSphere dashboard.
function StatBox({ title, value, icon, colors, note }) {
  return (
    <div className="dashboardBox" style={{ backgroundImage: `linear-gradient(to right, ${colors[0]}, ${colors[1]})` }}>
      <span className="icon" aria-hidden="true">{icon}</span>
      <h3>{title}</h3>
      <div className="value">{value}</div>
      <div className="bottomEle"><MdTrendingUp aria-hidden="true" /> {note}</div>
    </div>
  );
}

const STATUS_COLORS = { pending: '#d97706', processing: '#60a5fa', shipped: '#6d28d9', delivered: '#059669', cancelled: '#dc2626' };

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  const { theme } = useTheme();

  useEffect(() => {
    document.title = 'Dashboard | LuxeSphere Admin';
    api.get('/admin/stats').then((r) => setS(r.data)).catch((e) => setError(errorMessage(e)));
  }, []);

  if (error) return <div className="error-text" role="alert">{error}</div>;
  if (!s) return <Spinner />;

  const axis = theme === 'dark' ? '#bdb5a1' : '#5b5241';
  const totalOrders = Object.values(s.ordersByStatus).reduce((a, b) => a + b, 0) || 1;

  return (
    <>
      <div className="page-title"><h1>Dashboard</h1><span className="muted">Store overview</span></div>

      <div className="dashboardBoxWrapperRow">
        <StatBox title="Total revenue" value={formatPrice(s.totals.revenue)} icon={<FaRupeeSign />} colors={['#b8891d', '#5e430a']} note="Excluding cancelled orders" />
        <StatBox title="Total orders" value={s.totals.orders} icon={<MdShoppingCart />} colors={['#8a6a2a', '#2e2512']} note={`${s.ordersByStatus.pending || 0} awaiting processing`} />
        <StatBox title="Total products" value={s.totals.products} icon={<FaBoxOpen />} colors={['#6b5a33', '#1f1a10']} note={`${s.lowStock.length} low on stock`} />
        <StatBox title="Total users" value={s.totals.users} icon={<FaUsers />} colors={['#a0782b', '#3d2d0c']} note="Registered customers & admins" />
      </div>

      <div className="dash-grid">
        <section className="card" aria-labelledby="sales-title">
          <h2 id="sales-title" style={{ fontSize: 17 }}>Revenue — last 6 months</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={s.salesByMonth} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e9c25a" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#e9c25a" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#2a2519' : '#e4dac2'} />
                <XAxis dataKey="month" stroke={axis} tick={{ fontSize: 12 }} />
                <YAxis stroke={axis} tick={{ fontSize: 12 }} tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)} width={56} />
                <Tooltip formatter={(v, n) => (n === 'revenue' ? [formatPrice(v), 'Revenue'] : [v, 'Orders'])} contentStyle={{ background: theme === 'dark' ? '#111113' : '#fff', border: '1px solid #d4a937', borderRadius: 8, color: theme === 'dark' ? '#f6f1e3' : '#19150c' }} />
                <Area type="monotone" dataKey="revenue" stroke="#e9c25a" strokeWidth={2.5} fill="url(#rev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card" aria-labelledby="status-title">
          <h2 id="status-title" style={{ fontSize: 17 }}>Orders by status</h2>
          <div className="status-list">
            {Object.keys(STATUS_COLORS).map((k) => {
              const n = s.ordersByStatus[k] || 0;
              return (
                <div key={k}>
                  <div className="row between" style={{ fontSize: 14 }}><span style={{ textTransform: 'capitalize' }}>{k}</span><strong>{n}</strong></div>
                  <div className="bar" aria-hidden="true"><div style={{ width: `${(n / totalOrders) * 100}%`, background: STATUS_COLORS[k] }} /></div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="dash-grid">
        <section className="table-wrapper" aria-labelledby="recent-title">
          <div className="row between" style={{ padding: '16px 16px 0' }}>
            <h2 id="recent-title" style={{ fontSize: 17, margin: 0 }}>Recent orders</h2>
            <Link to="/admin/orders">View all</Link>
          </div>
          <table className="table">
            <thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Date</th></tr></thead>
            <tbody>
              {s.recentOrders.length === 0 && <tr><td colSpan={5} className="muted">No orders yet.</td></tr>}
              {s.recentOrders.map((o) => (
                <tr key={o._id}>
                  <td><Link to={`/admin/orders/${o._id}`}>{o.orderNumber}</Link></td>
                  <td>{o.user?.name || 'Deleted user'}</td>
                  <td>{formatPrice(o.totalAmount)}</td>
                  <td><span className={`badge badge-${o.status}`}>{o.status}</span></td>
                  <td>{formatDate(o.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div>
          <section className="card" aria-labelledby="low-title">
            <h2 id="low-title" style={{ fontSize: 17 }}><MdWarning color="#d97706" aria-hidden="true" /> Low stock</h2>
            {s.lowStock.length === 0 ? <p className="muted mb-0">All products are well stocked.</p> : (
              <ul className="mini-list">
                {s.lowStock.map((p) => (
                  <li key={p._id}>
                    <div style={{ width: 36, height: 36 }}><ProductImage src={p.images[0]} alt="" className="thumb" style={{ width: 36, height: 36 }} /></div>
                    <Link to={`/admin/products/${p._id}/edit`} className="grow">{p.name}</Link>
                    <span className={p.countInStock === 0 ? 'badge badge-cancelled' : 'badge badge-pending'}>{p.countInStock} left</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card" aria-labelledby="top-title">
            <h2 id="top-title" style={{ fontSize: 17 }}>Top sellers</h2>
            <ul className="mini-list">
              {s.topProducts.map((p) => (
                <li key={p._id}>
                  <div style={{ width: 36, height: 36 }}><ProductImage src={p.images[0]} alt="" className="thumb" style={{ width: 36, height: 36 }} /></div>
                  <span className="grow">{p.name}</span>
                  <strong>{p.sold} sold</strong>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
