import { useEffect, useState } from 'react';
import { FiEdit2, FiTrash2, FiPlus } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/Spinner';
import Modal from '../../components/Modal';

const EMPTY = { name: '', image: '', color: '#1a73e8' };

export default function Categories() {
  const { notify } = useToast();
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null); // {…category} or EMPTY
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get('/categories').then((r) => setList(r.data.categories)).catch((e) => notify(errorMessage(e), 'error'));
  useEffect(() => { document.title = 'Categories | LuxeSphere Admin'; load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (e) => {
    e.preventDefault();
    if (!editing.name.trim()) return setError('Name is required.');
    setBusy(true);
    setError('');
    try {
      const body = { name: editing.name.trim(), image: editing.image.trim(), color: editing.color };
      if (editing._id) await api.put(`/categories/${editing._id}`, body);
      else await api.post('/categories', body);
      notify(editing._id ? 'Category updated' : 'Category created');
      setEditing(null);
      load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    try {
      await api.delete(`/categories/${c._id}`);
      notify('Category deleted');
      load();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  return (
    <>
      <div className="page-title">
        <h1>Categories</h1>
        <button type="button" className="btn btn-primary" onClick={() => { setError(''); setEditing(EMPTY); }}><FiPlus aria-hidden="true" /> Add category</button>
      </div>
      {!list ? <Spinner /> : (
        <div className="table-wrapper">
          <table className="table">
            <thead><tr><th>Category</th><th>Slug</th><th>Products</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={4} className="muted">No categories yet.</td></tr>}
              {list.map((c) => (
                <tr key={c._id}>
                  <td>
                    <div className="row">
                      {c.image ? <img src={c.image} alt="" className="thumb" /> : <span className="thumb" style={{ background: c.color, display: 'inline-block' }} />}
                      <strong>{c.name}</strong>
                    </div>
                  </td>
                  <td className="muted">{c.slug}</td>
                  <td>{c.productCount}</td>
                  <td>
                    <div className="row" style={{ gap: 2 }}>
                      <button type="button" className="icon-btn" aria-label={`Edit ${c.name}`} onClick={() => { setError(''); setEditing({ ...EMPTY, ...c }); }}><FiEdit2 /></button>
                      <button type="button" className="icon-btn danger" aria-label={`Delete ${c.name}`} onClick={() => remove(c)} disabled={c.productCount > 0} title={c.productCount > 0 ? 'Move or delete its products first' : undefined}><FiTrash2 /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <Modal title={editing._id ? 'Edit category' : 'Add category'} onClose={() => setEditing(null)}>
          <form onSubmit={save}>
            <div className="field"><label htmlFor="c-name">Name *</label><input id="c-name" className="input" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} autoFocus /></div>
            <div className="field"><label htmlFor="c-img">Image URL</label><input id="c-img" className="input" value={editing.image} onChange={(e) => setEditing({ ...editing, image: e.target.value })} placeholder="https://…" /></div>
            <div className="field"><label htmlFor="c-color">Accent colour</label><input id="c-color" type="color" value={editing.color} onChange={(e) => setEditing({ ...editing, color: e.target.value })} style={{ width: 60, height: 40, border: 'none', background: 'none' }} /></div>
            {error && <div className="error-text" role="alert">{error}</div>}
            <div className="row"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button><button type="button" className="btn btn-outline" onClick={() => setEditing(null)}>Cancel</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
