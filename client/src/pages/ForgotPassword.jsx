import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MdEmail } from 'react-icons/md';
import api, { errorMessage } from '../utils/api';
import AuthShell from '../components/AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) return setError('Please enter your email.');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim() });
      setSent(data.message);
    } catch (err) {
      setError(errorMessage(err, 'Could not send the reset link. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Forgot your password?">
      {sent ? (
        <p role="status">{sent} Check your inbox (and spam folder).</p>
      ) : (
        <form onSubmit={submit} noValidate>
          <p className="muted">Enter your account email and we'll send you a link to reset your password.</p>
          <div className="field">
            <label htmlFor="email">Email</label>
            <div className="input-icon">
              <MdEmail aria-hidden="true" />
              <input id="email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoFocus />
            </div>
          </div>
          {error && <div className="error-text" role="alert">{error}</div>}
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
      <p className="center mt-2 mb-0"><Link to="/login">← Back to login</Link></p>
    </AuthShell>
  );
}
