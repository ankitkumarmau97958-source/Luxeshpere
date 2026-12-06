import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell, FiBellOff } from 'react-icons/fi';
import api, { errorMessage } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

// Shown on out-of-stock products: email me when it's back.
export default function NotifyMe({ productId, slug }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const [subscribed, setSubscribed] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    api.get(`/products/${productId}/notify-me`).then((r) => setSubscribed(r.data.subscribed)).catch(() => setSubscribed(false));
  }, [productId, user]);

  if (!user) {
    return (
      <p className="alert-info mt-2">
        <FiBell aria-hidden="true" /> <Link to="/login" state={{ from: `/product/${slug}` }}>Sign in to get notified</Link> when this is back in stock.
      </p>
    );
  }

  const toggle = async () => {
    setBusy(true);
    try {
      const { data } = subscribed
        ? await api.delete(`/products/${productId}/notify-me`)
        : await api.post(`/products/${productId}/notify-me`);
      setSubscribed(data.subscribed);
      notify(data.subscribed ? 'We’ll email you when it’s back' : 'Alert cancelled');
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (subscribed === null) return null;
  return subscribed ? (
    <div className="alert-success row between wrap mt-2">
      <span><FiBell aria-hidden="true" /> We’ll email {user.email} as soon as it’s back in stock.</span>
      <button type="button" className="btn btn-outline btn-sm" onClick={toggle} disabled={busy}><FiBellOff aria-hidden="true" /> Cancel alert</button>
    </div>
  ) : (
    <button type="button" className="btn btn-primary btn-lg mt-2" onClick={toggle} disabled={busy}>
      <FiBell aria-hidden="true" /> Notify me when available
    </button>
  );
}
