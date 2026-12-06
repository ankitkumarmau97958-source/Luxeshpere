import { useEffect, useState } from 'react';
import { FiEdit2, FiTrash2, FiPlus } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import AddressForm from '../../components/AddressForm';

export default function Profile() {
  const { user, setUser } = useAuth();
  const { notify } = useToast();
  const [info, setInfo] = useState({ name: user.name, phone: user.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [pwError, setPwError] = useState('');
  const [editing, setEditing] = useState(null); // address id | 'new' | null
  const [busy, setBusy] = useState('');

  useEffect(() => { document.title = 'My profile | LuxeSphere'; }, []);

  const saveInfo = async (e) => {
    e.preventDefault();
    if (!info.name.trim()) return notify('Name cannot be empty', 'error');
    setBusy('info');
    try {
      const { data } = await api.put('/auth/me', info);
      setUser(data.user);
      notify('Profile updated');
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy('');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwError('');
    if (pw.newPassword.length < 6) return setPwError('New password must be at least 6 characters.');
    if (pw.newPassword !== pw.confirm) return setPwError('New passwords do not match.');
    setBusy('pw');
    try {
      await api.put('/auth/password', { currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
      notify('Password changed');
    } catch (err) {
      setPwError(errorMessage(err));
    } finally {
      setBusy('');
    }
  };

  const saveAddress = async (addr) => {
    setBusy('addr');
    try {
      const { data } = editing === 'new' ? await api.post('/auth/addresses', addr) : await api.put(`/auth/addresses/${editing}`, addr);
      setUser({ ...user, addresses: data.addresses });
      setEditing(null);
      notify('Address saved');
    } catch (err) {
      notify(errorMessage(err), 'error');
    } finally {
      setBusy('');
    }
  };

  const removeAddress = async (id) => {
    if (!window.confirm('Delete this address?')) return;
    try {
      const { data } = await api.delete(`/auth/addresses/${id}`);
      setUser({ ...user, addresses: data.addresses });
      notify('Address deleted');
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  return (
    <>
      <div className="page-title"><h1>Profile & addresses</h1></div>

      <section className="card" aria-labelledby="info-title">
        <h2 id="info-title" style={{ fontSize: 18 }}>Personal information</h2>
        <form onSubmit={saveInfo}>
          <div className="grid-2">
            <div className="field"><label htmlFor="p-name">Full name</label><input id="p-name" className="input" value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></div>
            <div className="field"><label htmlFor="p-phone">Phone</label><input id="p-phone" className="input" inputMode="tel" value={info.phone} onChange={(e) => setInfo({ ...info, phone: e.target.value })} /></div>
          </div>
          <div className="field"><label htmlFor="p-email">Email</label><input id="p-email" className="input" value={user.email} disabled aria-describedby="email-hint" /><small id="email-hint" className="muted">Email cannot be changed.</small></div>
          <button className="btn btn-primary" disabled={busy === 'info'}>{busy === 'info' ? 'Saving…' : 'Save changes'}</button>
        </form>
      </section>

      <section className="card" aria-labelledby="addr-title">
        <div className="row between"><h2 id="addr-title" style={{ fontSize: 18, margin: 0 }}>Saved addresses</h2>
          {!editing && <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing('new')}><FiPlus aria-hidden="true" /> Add address</button>}
        </div>
        <div className="mt-2">
          {editing === 'new' && <AddressForm initial={{ fullName: user.name, phone: user.phone }} onSubmit={saveAddress} onCancel={() => setEditing(null)} busy={busy === 'addr'} />}
          {user.addresses?.length === 0 && editing !== 'new' && <p className="muted">No saved addresses yet.</p>}
          {user.addresses?.map((a) =>
            editing === a._id ? (
              <div key={a._id} className="mb-2"><AddressForm initial={a} onSubmit={saveAddress} onCancel={() => setEditing(null)} busy={busy === 'addr'} /></div>
            ) : (
              <div key={a._id} className="address-option" style={{ cursor: 'default' }}>
                <div className="grow">
                  <strong>{a.fullName}</strong> · {a.phone} {a.isDefault && <span className="badge badge-processing">Default</span>}<br />
                  <span className="muted">{a.address}, {a.city}{a.state ? `, ${a.state}` : ''} – {a.pincode}, {a.country}</span>
                </div>
                <button type="button" className="icon-btn" aria-label={`Edit address for ${a.fullName}`} onClick={() => setEditing(a._id)}><FiEdit2 /></button>
                <button type="button" className="icon-btn danger" aria-label={`Delete address for ${a.fullName}`} onClick={() => removeAddress(a._id)}><FiTrash2 /></button>
              </div>
            )
          )}
        </div>
      </section>

      <section className="card" aria-labelledby="pw-title">
        <h2 id="pw-title" style={{ fontSize: 18 }}>Change password</h2>
        <form onSubmit={changePassword} style={{ maxWidth: 420 }}>
          <div className="field"><label htmlFor="pw-cur">Current password</label><input id="pw-cur" type="password" className="input" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
          <div className="field"><label htmlFor="pw-new">New password</label><input id="pw-new" type="password" className="input" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></div>
          <div className="field"><label htmlFor="pw-conf">Confirm new password</label><input id="pw-conf" type="password" className="input" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
          {pwError && <div className="error-text" role="alert">{pwError}</div>}
          <button className="btn btn-primary" disabled={busy === 'pw'}>{busy === 'pw' ? 'Updating…' : 'Update password'}</button>
        </form>
      </section>
    </>
  );
}
