import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiTrash2 } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { formatDate } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';

export default function Users() {
  const { user: me } = useAuth();
  const { notify } = useToast();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState(params.get('search') || '');
  const page = Number(params.get('page')) || 1;

  const load = () => {
    const q = new URLSearchParams({ page: String(page), limit: '15' });
    if (params.get('search')) q.set('search', params.get('search'));
    api.get(`/users?${q}`).then((r) => setData(r.data)).catch((e) => notify(errorMessage(e), 'error'));
  };
  useEffect(() => { document.title = 'Users | LuxeSphere Admin'; }, []);
  useEffect(() => { load(); }, [params]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = async (u, changes, msg) => {
    try {
      await api.put(`/users/${u._id}`, changes);
      notify(msg);
      load();
    } catch (e) {
      notify(errorMessage(e), 'error');
    }
  };

  const remove = async (u) => {
    if (!window.confirm(`Delete ${u.name}'s account? Their orders are kept.`)) return;
    try {
      await api.delete(`/users/${u._id}`);
      notify('User deleted');
      load();
    } catch (e) {
      notify(errorMessage(e), 'error');
    }
  };

  return (
    <>
      <div className="page-title"><h1>Users {data && <span className="muted" style={{ fontSize: 16 }}>({data.total})</span>}</h1></div>
      <form className="toolbar" role="search" onSubmit={(e) => { e.preventDefault(); setParams(search.trim() ? { search: search.trim() } : {}); }}>
        <label htmlFor="u-search" className="sr-only">Search users</label>
        <input id="u-search" className="input" placeholder="Search by name or email…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn btn-outline">Search</button>
      </form>
      {!data ? <Spinner /> : (
        <div className="table-wrapper">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data.users.length === 0 && <tr><td colSpan={6} className="muted">No users found.</td></tr>}
              {data.users.map((u) => {
                const self = u._id === me?.id;
                return (
                  <tr key={u._id}>
                    <td><strong>{u.name}</strong> {self && <span className="muted">(you)</span>}</td>
                    <td>{u.email}</td>
                    <td>
                      <label htmlFor={`role-${u._id}`} className="sr-only">Role for {u.name}</label>
                      <select id={`role-${u._id}`} className="select" value={u.role} disabled={self} onChange={(e) => update(u, { role: e.target.value }, `${u.name} is now ${e.target.value === 'admin' ? 'an admin' : 'a customer'}`)} style={{ width: 'auto' }}>
                        <option value="user">Customer</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td>
                      <button type="button" className={`badge ${u.isActive ? 'badge-on' : 'badge-off'}`} style={{ border: 'none', cursor: self ? 'not-allowed' : 'pointer' }} disabled={self}
                        onClick={() => update(u, { isActive: !u.isActive }, u.isActive ? `${u.name} disabled` : `${u.name} enabled`)}
                        aria-label={`${u.isActive ? 'Disable' : 'Enable'} ${u.name}`}>
                        {u.isActive ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td>{formatDate(u.createdAt)}</td>
                    <td><button type="button" className="icon-btn danger" disabled={self} aria-label={`Delete ${u.name}`} onClick={() => remove(u)}><FiTrash2 /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={page} totalPages={data.totalPages} onChange={(p) => setParams({ ...Object.fromEntries(params), page: String(p) })} />}
    </>
  );
}
