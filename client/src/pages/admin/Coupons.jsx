import { useEffect, useState } from 'react';
import { FiEdit2, FiTrash2, FiPlus } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { formatPrice, formatDate } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/Spinner';
import Modal from '../../components/Modal';

const EMPTY = { code: '', type: 'percent', value: '', minOrder: 0, maxDiscount: 0, usageLimit: 0, expiresAt: '', isActive: true };

export default function Coupons() {
  const { notify } = useToast();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState('');

  const load = () => api.get('/coupons').then((r) => setList(r.data.coupons)).catch((e) => notify(errorMessage(e), 'error'));
  useEffect(() => { document.title = 'Coupons | LuxeSphere Admin'; load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (e) => setEditing({ ...editing, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setError('');
    if (!editing.code.trim()) return setError('Code is required.');
    if (!(Number(editing.value) > 0)) return setError('Value must be greater than 0.');
    const body = {
      ...editing,
      code: editing.code.trim().toUpperCase(),
      value: Number(editing.value),
      minOrder: Number(editing.minOrder) || 0,
      maxDiscount: Number(editing.maxDiscount) || 0,
      usageLimit: Number(editing.usageLimit) || 0,
      expiresAt: editing.expiresAt || null
    };
    try {
      if (editing._id) await api.put(`/coupons/${editing._id}`, body);
      else await api.post('/coupons', body);
      notify('Coupon saved');
      setEditing(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete coupon ${c.code}?`)) return;
    try { await api.delete(`/coupons/${c._id}`); notify('Coupon deleted'); load(); } catch (e) { notify(errorMessage(e), 'error'); }
  };

  const toggle = async (c) => {
    try { await api.put(`/coupons/${c._id}`, { isActive: !c.isActive }); load(); } catch (e) { notify(errorMessage(e), 'error'); }
  };

  return (
    <>
      <div className="page-title">
        <h1>Coupons</h1>
        <button type="button" className="btn btn-primary" onClick={() => { setError(''); setEditing(EMPTY); }}><FiPlus aria-hidden="true" /> New coupon</button>
      </div>
      {!list ? <Spinner /> : (
        <div className="table-wrapper">
          <table className="table">
            <thead><tr><th>Code</th><th>Discount</th><th>Min. order</th><th>Used</th><th>Expires</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={7} className="muted">No coupons yet.</td></tr>}
              {list.map((c) => (
                <tr key={c._id}>
                  <td><strong>{c.code}</strong></td>
                  <td>{c.type === 'percent' ? `${c.value}%` : formatPrice(c.value)}{c.maxDiscount > 0 && <div className="muted" style={{ fontSize: 12 }}>up to {formatPrice(c.maxDiscount)}</div>}</td>
                  <td>{c.minOrder ? formatPrice(c.minOrder) : '—'}</td>
                  <td>{c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                  <td>{c.expiresAt ? formatDate(c.expiresAt) : 'Never'}</td>
                  <td><button type="button" className={`badge ${c.isActive ? 'badge-on' : 'badge-off'}`} style={{ border: 'none', cursor: 'pointer' }} onClick={() => toggle(c)} aria-label={`${c.isActive ? 'Deactivate' : 'Activate'} ${c.code}`}>{c.isActive ? 'Active' : 'Inactive'}</button></td>
                  <td>
                    <div className="row" style={{ gap: 2 }}>
                      <button type="button" className="icon-btn" aria-label={`Edit ${c.code}`} onClick={() => { setError(''); setEditing({ ...EMPTY, ...c, expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : '' }); }}><FiEdit2 /></button>
                      <button type="button" className="icon-btn danger" aria-label={`Delete ${c.code}`} onClick={() => remove(c)}><FiTrash2 /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <Modal title={editing._id ? `Edit ${editing.code}` : 'New coupon'} onClose={() => setEditing(null)}>
          <form onSubmit={save} noValidate>
            <div className="grid-2">
              <div className="field"><label htmlFor="cp-code">Code *</label><input id="cp-code" name="code" className="input" value={editing.code} onChange={set} style={{ textTransform: 'uppercase' }} /></div>
              <div className="field"><label htmlFor="cp-type">Type</label>
                <select id="cp-type" name="type" className="select" value={editing.type} onChange={set}><option value="percent">Percent (%)</option><option value="fixed">Fixed (₹)</option></select>
              </div>
              <div className="field"><label htmlFor="cp-value">Value *</label><input id="cp-value" name="value" type="number" min="1" className="input" value={editing.value} onChange={set} /></div>
              <div className="field"><label htmlFor="cp-max">Max discount (₹, 0 = none)</label><input id="cp-max" name="maxDiscount" type="number" min="0" className="input" value={editing.maxDiscount} onChange={set} /></div>
              <div className="field"><label htmlFor="cp-min">Minimum order (₹)</label><input id="cp-min" name="minOrder" type="number" min="0" className="input" value={editing.minOrder} onChange={set} /></div>
              <div className="field"><label htmlFor="cp-limit">Usage limit (0 = unlimited)</label><input id="cp-limit" name="usageLimit" type="number" min="0" className="input" value={editing.usageLimit} onChange={set} /></div>
              <div className="field"><label htmlFor="cp-exp">Expires on</label><input id="cp-exp" name="expiresAt" type="date" className="input" value={editing.expiresAt} onChange={set} /></div>
            </div>
            <label className="check mb-2"><input type="checkbox" name="isActive" checked={editing.isActive} onChange={set} /> Active</label>
            {error && <div className="error-text" role="alert">{error}</div>}
            <div className="row"><button className="btn btn-primary">Save coupon</button><button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
