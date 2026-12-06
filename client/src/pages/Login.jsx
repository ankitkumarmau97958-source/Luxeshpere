import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MdEmail } from 'react-icons/md';
import { RiLockPasswordFill } from 'react-icons/ri';
import { IoEye, IoEyeOff } from 'react-icons/io5';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../utils/api';
import AuthShell from '../components/AuthShell';
import GoogleButton from '../components/GoogleButton';

export default function Login() {
  const { user, login, googleLogin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const from = location.state?.from;
  // Admins always land in the admin panel (or the admin page they were trying to open);
  // customers go back to where they came from.
  const destination = (u) => {
    if (u?.role === 'admin') return from && from.startsWith('/admin') ? from : '/admin';
    return from && !from.startsWith('/admin') ? from : '/';
  };
  const after = (u) => navigate(destination(u), { replace: true });

  // Already signed in: don't silently bounce back to the store — say who is signed in
  // and offer to switch accounts (e.g. from a customer account to the admin account).
  if (user && !busy) {
    return (
      <AuthShell title="You're already signed in">
        <p className="mb-2">Signed in as <strong>{user.name}</strong> ({user.email}){user.role === 'admin' ? ' · Admin' : ''}.</p>
        <div className="row wrap" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          {user.role === 'admin' && <Link to="/admin" className="btn btn-primary btn-lg">Go to admin panel</Link>}
          <Link to={destination(user)} className={`btn btn-lg ${user.role === 'admin' ? 'btn-outline' : 'btn-primary'}`}>
            {user.role === 'admin' ? 'Go to the store' : 'Continue shopping'}
          </Link>
          <button type="button" className="btn btn-outline btn-lg" onClick={logout}>Sign out and use another account</button>
        </div>
      </AuthShell>
    );
  }

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.email.trim() || !form.password) return setError('Please enter your email and password.');
    setBusy(true);
    try {
      const u = await login(form.email.trim(), form.password);
      after(u);
    } catch (err) {
      setError(errorMessage(err, 'Login failed. Please try again.'));
      setBusy(false);
    }
  };

  const onGoogle = async (credential) => {
    setError('');
    setBusy(true);
    try {
      after(await googleLogin(credential));
    } catch (err) {
      setError(errorMessage(err, 'Google sign-in failed.'));
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Login to LuxeSphere">
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-icon">
            <MdEmail aria-hidden="true" />
            <input id="email" name="email" type="email" className="input" autoComplete="email" value={form.email} onChange={set} placeholder="you@example.com" autoFocus />
          </div>
        </div>
        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="input-icon">
            <RiLockPasswordFill aria-hidden="true" />
            <input id="password" name="password" type={show ? 'text' : 'password'} className="input" autoComplete="current-password" value={form.password} onChange={set} placeholder="Your password" />
            <button type="button" className="icon-btn reveal" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <IoEyeOff /> : <IoEye />}
            </button>
          </div>
        </div>
        <p className="mt-1 mb-1" style={{ textAlign: 'right' }}><Link to="/forgot-password">Forgot password?</Link></p>
        {error && <div className="error-text" role="alert">{error}</div>}
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <GoogleButton onCredential={onGoogle} />
      <p className="center mt-2 mb-0 muted">
        Don't have an account? <Link to="/register" state={location.state}>Register</Link>
      </p>
      <p className="center mt-1 mb-0"><Link to="/">← Continue shopping</Link></p>
    </AuthShell>
  );
}
