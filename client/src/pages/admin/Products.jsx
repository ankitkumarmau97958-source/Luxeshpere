import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiEdit2, FiTrash2, FiEye, FiPlus, FiStar } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { formatPrice } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import Pagination from '../../components/Pagination';
import Spinner from '../../components/Spinner';
import ProductImage from '../../components/ProductImage';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const { notify } = useToast();
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState(null);
  const [search, setSearch] = useState(params.get('search') || '');
  const page = Number(params.get('page')) || 1;
  const category = params.get('category') || '';

  const load = () => {
    const q = new URLSearchParams({ page: String(page), limit: '10', sort: 'newest' });
    if (params.get('search')) q.set('search', params.get('search'));
    if (category) q.set('category', category);
    api.get(`/products?${q}`).then((r) => setData(r.data)).catch((e) => notify(errorMessage(e), 'error'));
  };

  useEffect(() => { document.title = 'Products | LuxeSphere Admin'; api.get('/categories').then((r) => setCategories(r.data.categories)); }, []);
  useEffect(() => { load(); }, [params]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSearch(params.get('search') || ''); }, [params]);

  const set = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/products/${p._id}`);
      notify('Product deleted');
      load();
    } catch (e) {
      notify(errorMessage(e), 'error');
    }
  };

  return (
    <>
      <div className="page-title">
        <h1>Products {data && <span className="muted" style={{ fontSize: 16 }}>({data.total})</span>}</h1>
        <Link to="/admin/products/new" className="btn btn-primary"><FiPlus aria-hidden="true" /> Add product</Link>
      </div>
      <form className="toolbar" role="search" onSubmit={(e) => { e.preventDefault(); set({ search: search.trim() }); }}>
        <label htmlFor="p-search" className="sr-only">Search products</label>
        <input id="p-search" className="input" placeholder="Search by name or brand…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label htmlFor="p-cat" className="sr-only">Filter by category</label>
        <select id="p-cat" className="select" value={category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <button className="btn btn-outline">Search</button>
      </form>

      {!data ? <Spinner /> : (
        <div className="table-wrapper">
          <table className="table">
            <thead><tr><th>Product</th><th>Category</th><th>Price</th><th>Stock</th><th>Rating</th><th>Sold</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {data.products.length === 0 && <tr><td colSpan={7} className="muted">No products found.</td></tr>}
              {data.products.map((p) => (
                <tr key={p._id}>
                  <td>
                    <div className="row">
                      <div style={{ width: 44, height: 44 }}><ProductImage src={p.images[0]} alt="" className="thumb" /></div>
                      <div>
                        <strong>{p.name}</strong> {p.isFeatured && <FiStar title="Featured" aria-label="Featured" color="#d97706" />}
                        <div className="muted" style={{ fontSize: 12 }}>{p.brand}</div>
                      </div>
                    </div>
                  </td>
                  <td>{p.category?.name || '—'}</td>
                  <td>
                    <strong>{formatPrice(p.finalPrice)}</strong>
                    {p.discount > 0 && <div className="muted" style={{ fontSize: 12 }}><s>{formatPrice(p.price)}</s> −{p.discount}%</div>}
                  </td>
                  <td><span className={p.countInStock === 0 ? 'badge badge-cancelled' : p.countInStock < 5 ? 'badge badge-pending' : 'badge badge-delivered'}>{p.countInStock}</span></td>
                  <td>{p.rating ? `${p.rating} ★ (${p.numReviews})` : '—'}</td>
                  <td>{p.sold}</td>
                  <td>
                    <div className="row" style={{ gap: 2 }}>
                      <Link to={`/product/${p.slug}`} className="icon-btn" aria-label={`View ${p.name} in store`}><FiEye /></Link>
                      <Link to={`/admin/products/${p._id}/edit`} className="icon-btn" aria-label={`Edit ${p.name}`}><FiEdit2 /></Link>
                      <button type="button" className="icon-btn danger" aria-label={`Delete ${p.name}`} onClick={() => remove(p)}><FiTrash2 /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <Pagination page={page} totalPages={data.totalPages} onChange={(p) => set({ page: String(p) })} />}
    </>
  );
}
