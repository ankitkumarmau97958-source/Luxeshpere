import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { MdEmail, MdPerson } from 'react-icons/md';
import { RiLockPasswordFill } from 'react-icons/ri';
import { IoEye, IoEyeOff } from 'react-icons/io5';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/api';
import AuthShell from '../components/AuthShell';

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim() || !form.password) return setError('Please fill in all fields.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (form.password !== form.confirm) return setError('Passwords do not match.');
    setBusy(true);
    try {
      await register(form.name.trim(), form.email.trim(), form.password);
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setError(errorMessage(err, 'Could not create your account.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your LuxeSphere account">
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="name">Full name</label>
          <div className="input-icon">
            <MdPerson aria-hidden="true" />
            <input id="name" name="name" className="input" autoComplete="name" value={form.name} onChange={set} autoFocus />
          </div>
        </div>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-icon">
            <MdEmail aria-hidden="true" />
            <input id="email" name="email" type="email" className="input" autoComplete="email" value={form.email} onChange={set} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="input-icon">
            <RiLockPasswordFill aria-hidden="true" />
            <input id="password" name="password" type={show ? 'text' : 'password'} className="input" autoComplete="new-password" value={form.password} onChange={set} aria-describedby="pw-hint" />
            <button type="button" className="icon-btn reveal" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <IoEyeOff /> : <IoEye />}
            </button>
          </div>
          <small id="pw-hint" className="muted">At least 6 characters.</small>
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm password</label>
          <div className="input-icon">
            <RiLockPasswordFill aria-hidden="true" />
            <input id="confirm" name="confirm" type={show ? 'text' : 'password'} className="input" autoComplete="new-password" value={form.confirm} onChange={set} />
          </div>
        </div>
        {error && <div className="error-text" role="alert">{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="center mt-2 mb-0 muted">
        Already have an account? <Link to="/login" state={location.state}>Sign in</Link>
      </p>
    </AuthShell>
  );
}
