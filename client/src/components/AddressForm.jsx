import { useState } from 'react';

const EMPTY = { fullName: '', phone: '', address: '', city: '', state: '', pincode: '', country: 'India' };

export const validateAddress = (a) => {
  if (!a.fullName?.trim()) return 'Please enter the full name.';
  if (!/^[0-9+\-\s]{10,15}$/.test(a.phone || '')) return 'Please enter a valid 10-digit phone number.';
  if (!a.address?.trim()) return 'Please enter the street address.';
  if (!a.city?.trim()) return 'Please enter the city.';
  if (!/^[0-9]{6}$/.test(a.pincode || '')) return 'Please enter a valid 6-digit PIN code.';
  return '';
};

export default function AddressForm({ initial, onSubmit, onCancel, submitLabel = 'Save address', showDefault = true, busy }) {
  const [a, setA] = useState({ ...EMPTY, ...initial });
  const [error, setError] = useState('');
  const set = (e) => setA({ ...a, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const submit = (e) => {
    e.preventDefault();
    const msg = validateAddress(a);
    if (msg) return setError(msg);
    setError('');
    onSubmit(a);
  };

  const field = (name, label, props = {}) => (
    <div className="field">
      <label htmlFor={`addr-${name}`}>{label}</label>
      <input id={`addr-${name}`} name={name} className="input" value={a[name] || ''} onChange={set} {...props} />
    </div>
  );

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid-2">
        {field('fullName', 'Full name', { autoComplete: 'name' })}
        {field('phone', 'Phone number', { autoComplete: 'tel', inputMode: 'tel' })}
      </div>
      {field('address', 'Street address, house no.', { autoComplete: 'street-address' })}
      <div className="grid-2">
        {field('city', 'City', { autoComplete: 'address-level2' })}
        {field('state', 'State', { autoComplete: 'address-level1' })}
        {field('pincode', 'PIN code', { autoComplete: 'postal-code', inputMode: 'numeric', maxLength: 6 })}
        {field('country', 'Country', { autoComplete: 'country-name' })}
      </div>
      {showDefault && (
        <label className="check mb-2"><input type="checkbox" name="isDefault" checked={!!a.isDefault} onChange={set} /> Make this my default address</label>
      )}
      {error && <div className="error-text" role="alert">{error}</div>}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
