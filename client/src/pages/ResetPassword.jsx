import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { RiLockPasswordFill } from 'react-icons/ri';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/api';
import AuthShell from '../components/AuthShell';

export default function ResetPassword() {
  const { token } = useParams();
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      const u = await resetPassword(token, form.password);
      navigate(u.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not reset your password.'));
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="password">New password</label>
          <div className="input-icon">
            <RiLockPasswordFill aria-hidden="true" />
            <input id="password" name="password" type="password" className="input" autoComplete="new-password" value={form.password} onChange={set} autoFocus />
          </div>
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm new password</label>
          <div className="input-icon">
            <RiLockPasswordFill aria-hidden="true" />
            <input id="confirm" name="confirm" type="password" className="input" autoComplete="new-password" value={form.confirm} onChange={set} />
          </div>
        </div>
        {error && <div className="error-text" role="alert">{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button>
      </form>
      <p className="center mt-2 mb-0"><Link to="/forgot-password">Request a new link</Link> · <Link to="/login">Login</Link></p>
    </AuthShell>
  );
}
