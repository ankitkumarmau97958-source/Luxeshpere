import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiUpload, FiX, FiLink } from 'react-icons/fi';
import api, { errorMessage } from '../../utils/api';
import { formatPrice } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import Spinner from '../../components/Spinner';

// Downscale an uploaded image to keep the database light (max 900px, JPEG ~80%).
const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = () => { img.src = reader.result; };
    reader.onerror = reject;
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = () => reject(new Error('Not a valid image'));
    reader.readAsDataURL(file);
  });

const EMPTY = { name: '', brand: '', description: '', category: '', price: '', discount: 0, countInStock: '', images: [], isFeatured: false };

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { notify } = useToast();
  const [form, setForm] = useState(isEdit ? null : EMPTY);
  const [categories, setCategories] = useState([]);
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = `${isEdit ? 'Edit' : 'Add'} product | LuxeSphere Admin`;
    api.get('/categories').then((r) => setCategories(r.data.categories));
    if (isEdit) {
      api.get(`/products/${id}`).then(({ data }) => {
        const p = data.product;
        setForm({ name: p.name, brand: p.brand, description: p.description, category: p.category?._id || '', price: p.price, discount: p.discount, countInStock: p.countInStock, images: p.images, isFeatured: p.isFeatured });
      }).catch((e) => setError(errorMessage(e)));
    }
  }, [id, isEdit]);

  if (!form) return error ? <div className="error-text" role="alert">{error}</div> : <Spinner />;

  const set = (e) => setForm({ ...form, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const addUrl = () => {
    const url = imageUrl.trim();
    if (!/^https?:\/\/.+/i.test(url)) return notify('Please enter a valid image URL starting with http(s)://', 'error');
    setForm({ ...form, images: [...form.images, url] });
    setImageUrl('');
  };

  const upload = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    try {
      const urls = await Promise.all(files.slice(0, 6).map(fileToDataUrl));
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }));
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) return setError('Product name is required.');
    if (!form.category) return setError('Please choose a category.');
    if (form.price === '' || Number(form.price) < 0) return setError('Please enter a valid price.');
    if (form.countInStock === '' || Number(form.countInStock) < 0) return setError('Please enter the stock quantity.');
    if (form.images.length === 0) return setError('Please add at least one image.');
    setBusy(true);
    const body = { ...form, price: Number(form.price), discount: Number(form.discount) || 0, countInStock: Number(form.countInStock) };
    try {
      if (isEdit) await api.put(`/products/${id}`, body);
      else await api.post('/products', body);
      notify(isEdit ? 'Product updated' : 'Product created');
      navigate('/admin/products');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  const finalPrice = Math.round(Number(form.price || 0) * (1 - Number(form.discount || 0) / 100));

  return (
    <>
      <div className="page-title">
        <h1>{isEdit ? 'Edit product' : 'Add product'}</h1>
        <Link to="/admin/products" className="btn btn-outline">← Back to products</Link>
      </div>
      <form onSubmit={submit} noValidate>
        <div className="dash-grid">
          <div>
            <section className="card">
              <h2 style={{ fontSize: 17 }}>Basic information</h2>
              <div className="field"><label htmlFor="f-name">Product name *</label><input id="f-name" name="name" className="input" value={form.name} onChange={set} maxLength={150} /></div>
              <div className="grid-2">
                <div className="field"><label htmlFor="f-brand">Brand</label><input id="f-brand" name="brand" className="input" value={form.brand} onChange={set} /></div>
                <div className="field">
                  <label htmlFor="f-cat">Category *</label>
                  <select id="f-cat" name="category" className="select" value={form.category} onChange={set}>
                    <option value="">Choose a category</option>
                    {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="field"><label htmlFor="f-desc">Description</label><textarea id="f-desc" name="description" className="textarea" rows={6} value={form.description} onChange={set} /></div>
            </section>
            <section className="card">
              <h2 style={{ fontSize: 17 }}>Images *</h2>
              <div className="row wrap">
                <label className="btn btn-outline" htmlFor="f-files"><FiUpload aria-hidden="true" /> Upload images</label>
                <input id="f-files" type="file" accept="image/*" multiple onChange={upload} className="sr-only" />
                <span className="muted">or</span>
                <div className="row grow" style={{ minWidth: 260 }}>
                  <label htmlFor="f-url" className="sr-only">Image URL</label>
                  <input id="f-url" className="input" placeholder="Paste an image URL" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }} />
                  <button type="button" className="btn btn-outline" onClick={addUrl}><FiLink aria-hidden="true" /> Add</button>
                </div>
              </div>
              <div className="image-list">
                {form.images.map((src, i) => (
                  <div className="item" key={`${i}-${src.slice(-20)}`}>
                    <img src={src} alt={`Product image ${i + 1}`} />
                    <button type="button" aria-label={`Remove image ${i + 1}`} onClick={() => setForm({ ...form, images: form.images.filter((_, j) => j !== i) })}><FiX /></button>
                  </div>
                ))}
              </div>
              <p className="muted mt-1 mb-0" style={{ fontSize: 13 }}>The first image is used as the main photo. Uploads are resized automatically.</p>
            </section>
          </div>
          <div>
            <section className="card">
              <h2 style={{ fontSize: 17 }}>Pricing & stock</h2>
              <div className="field"><label htmlFor="f-price">Price (₹) *</label><input id="f-price" name="price" type="number" min="0" className="input" value={form.price} onChange={set} /></div>
              <div className="field"><label htmlFor="f-disc">Discount (%)</label><input id="f-disc" name="discount" type="number" min="0" max="90" className="input" value={form.discount} onChange={set} /></div>
              <p className="muted">Customer pays: <strong style={{ color: 'var(--text)' }}>{formatPrice(finalPrice)}</strong></p>
              <div className="field"><label htmlFor="f-stock">Stock quantity *</label><input id="f-stock" name="countInStock" type="number" min="0" className="input" value={form.countInStock} onChange={set} /></div>
              <label className="check"><input type="checkbox" name="isFeatured" checked={form.isFeatured} onChange={set} /> Show in “Featured products”</label>
            </section>
            {error && <div className="error-text mt-2" role="alert">{error}</div>}
            <button className="btn btn-primary btn-block btn-lg mt-2" disabled={busy}>{busy ? 'Saving…' : isEdit ? 'Save changes' : 'Publish product'}</button>
          </div>
        </div>
      </form>
    </>
  );
}
