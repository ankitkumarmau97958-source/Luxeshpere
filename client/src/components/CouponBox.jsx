import { useState } from 'react';
import { FiTag, FiX } from 'react-icons/fi';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../utils/api';
import { formatPrice } from '../utils/format';

// Apply / remove a coupon. Used on both the cart and the checkout summary.
export default function CouponBox() {
  const { coupon, totals, applyCoupon, removeCoupon } = useCart();
  const { notify } = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = async (e) => {
    e.preventDefault();
    if (!code.trim()) return setError('Enter a coupon code.');
    setError('');
    setBusy(true);
    try {
      await applyCoupon(code.trim().toUpperCase());
      setCode('');
      notify('Coupon applied');
    } catch (err) {
      setError(errorMessage(err, 'Could not apply this coupon.'));
    } finally {
      setBusy(false);
    }
  };

  if (coupon) {
    return (
      <div className="alert-success row between mb-2">
        <span>
          <FiTag aria-hidden="true" /> <strong>{coupon.code}</strong> applied
          {totals.discount > 0 && <span style={{ display: 'block', fontSize: 13 }}>You save {formatPrice(totals.discount)}</span>}
        </span>
        <button type="button" className="icon-btn" onClick={removeCoupon} aria-label="Remove coupon"><FiX /></button>
      </div>
    );
  }

  return (
    <form onSubmit={apply} className="mb-2" noValidate>
      <label htmlFor="coupon" className="label">Have a coupon?</label>
      <div className="row">
        <input id="coupon" className="input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. WELCOME10" autoComplete="off" />
        <button className="btn btn-outline" disabled={busy}>{busy ? '…' : 'Apply'}</button>
      </div>
      {error && <div className="error-text mt-1" role="alert">{error}</div>}
    </form>
  );
}
