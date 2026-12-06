import { useState } from 'react';
import { MdAssignmentReturn } from 'react-icons/md';
import api, { errorMessage } from '../utils/api';
import { formatDate, formatPrice } from '../utils/format';
import { useToast } from '../context/ToastContext';

export const RETURN_WINDOW_DAYS = 7;

export const canRequestReturn = (order) =>
  order.status === 'delivered' &&
  !order.returnRequest?.status &&
  !!order.deliveredAt &&
  Date.now() - new Date(order.deliveredAt).getTime() <= RETURN_WINDOW_DAYS * 86400000;

const TITLE = { requested: 'Return requested', approved: 'Return approved', rejected: 'Return rejected' };
const BADGE = { requested: 'badge-pending', approved: 'badge-delivered', rejected: 'badge-cancelled' };

// Customer: request a return. Admin (`admin` prop): approve or reject a pending request.
export default function ReturnPanel({ order, admin = false, onChange }) {
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const rr = order.returnRequest;

  const request = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 5) return setError('Please tell us why you are returning it (at least 5 characters).');
    setError('');
    setBusy(true);
    try {
      const { data } = await api.post(`/orders/${order._id}/return`, { reason: reason.trim() });
      notify('Return requested. We’ll get back to you soon.');
      onChange(data.order);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (action) => {
    if (action === 'approve' && !window.confirm('Approve this return? Stock is restored and the order is marked returned.')) return;
    setBusy(true);
    try {
      const { data } = await api.put(`/orders/${order._id}/return`, { action, note: note.trim() });
      notify(action === 'approve' ? 'Return approved' : 'Return rejected');
      onChange(data.order);
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (rr?.status) {
    return (
      <div className="card mt-2 no-print" aria-labelledby="return-title">
        <div className="row between wrap">
          <h2 id="return-title" style={{ fontSize: 17, margin: 0 }}><MdAssignmentReturn aria-hidden="true" /> {TITLE[rr.status]}</h2>
          <span className={`badge ${BADGE[rr.status]}`}>{rr.status}</span>
        </div>
        <p className="mb-0 mt-1"><strong>Reason:</strong> {rr.reason}</p>
        {rr.requestedAt && <p className="muted mb-0" style={{ fontSize: 13 }}>Requested on {formatDate(rr.requestedAt, true)}</p>}
        {rr.note && <p className="mb-0 mt-1"><strong>Store note:</strong> {rr.note}</p>}
        {rr.status === 'approved' && <p className="text-success mb-0 mt-1">Refund of {formatPrice(rr.refundAmount ?? order.totalAmount)} will be processed to your original payment method.</p>}
        {admin && rr.status === 'requested' && (
          <div className="mt-2">
            <label htmlFor="return-note" className="label">Note to customer (optional)</label>
            <textarea id="return-note" className="textarea" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Pickup scheduled for Monday" />
            <div className="row mt-1">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => resolve('approve')}>Approve & refund</button>
              <button type="button" className="btn btn-danger" disabled={busy} onClick={() => resolve('reject')}>Reject</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (admin || !canRequestReturn(order)) return null;

  const lastDay = new Date(new Date(order.deliveredAt).getTime() + RETURN_WINDOW_DAYS * 86400000);
  return (
    <div className="card mt-2 no-print">
      {!open ? (
        <div className="row between wrap">
          <span>Not happy with your order? You can return it until <strong>{formatDate(lastDay)}</strong>.</span>
          <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}><MdAssignmentReturn aria-hidden="true" /> Request a return</button>
        </div>
      ) : (
        <form onSubmit={request} noValidate>
          <h2 style={{ fontSize: 17 }}>Request a return</h2>
          <div className="field">
            <label htmlFor="return-reason">Reason for return</label>
            <textarea id="return-reason" className="textarea" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. The size doesn’t fit, item arrived damaged…" />
          </div>
          {error && <div className="error-text" role="alert">{error}</div>}
          <div className="row">
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Submit return request'}</button>
            <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
