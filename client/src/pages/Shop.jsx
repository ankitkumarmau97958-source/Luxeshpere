import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FiFilter, FiX } from 'react-icons/fi';
import api from '../utils/api';
import ProductGrid from '../components/ProductGrid';
import Pagination from '../components/Pagination';
import Stars from '../components/Stars';

const SORTS = [
  ['newest', 'Newest first'],
  ['popular', 'Best selling'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['rating', 'Top rated'],
  ['discount', 'Biggest discount']
];
const PRICE_RANGES = [
  ['', '', 'Any price'],
  ['', '999', 'Under ₹999'],
  ['1000', '4999', '₹1,000 – ₹4,999'],
  ['5000', '19999', '₹5,000 – ₹19,999'],
  ['20000', '', '₹20,000 & above']
];

export default function Shop() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [data, setData] = useState({ products: null, total: 0, totalPages: 0 });
  const [filtersOpen, setFiltersOpen] = useState(false);

  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const minRating = params.get('minRating') || '';
  const inStock = params.get('inStock') === 'true';
  const featured = params.get('featured') === 'true';
  const onSale = params.get('onSale') === 'true';
  const page = Number(params.get('page')) || 1;

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v === '' || v === false || v == null ? next.delete(k) : next.set(k, v)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.categories)).catch(() => {});
  }, []);

  useEffect(() => {
    setData((d) => ({ ...d, products: null }));
    const query = new URLSearchParams({ limit: '12', page: String(page), sort });
    if (q) query.set('search', q);
    if (category) query.set('category', category);
    if (minPrice) query.set('minPrice', minPrice);
    if (maxPrice) query.set('maxPrice', maxPrice);
    if (minRating) query.set('minRating', minRating);
    if (inStock) query.set('inStock', 'true');
    if (featured) query.set('featured', 'true');
    if (onSale) query.set('onSale', 'true');
    api
      .get(`/products?${query}`)
      .then((r) => setData(r.data))
      .catch(() => setData({ products: [], total: 0, totalPages: 0 }));
    window.scrollTo(0, 0);
  }, [q, category, sort, minPrice, maxPrice, minRating, inStock, featured, onSale, page]);

  const catName = categories.find((c) => c.slug === category)?.name;
  const title = q ? `Results for “${q}”` : onSale ? 'Deals & offers' : featured ? 'Featured products' : catName || 'All products';
  useEffect(() => { document.title = `${title} | LuxeSphere`; }, [title]);

  const activeChips = [
    q && { label: `Search: ${q}`, clear: { q: '' } },
    catName && { label: catName, clear: { category: '' } },
    (minPrice || maxPrice) && { label: PRICE_RANGES.find((r) => r[0] === minPrice && r[1] === maxPrice)?.[2] || 'Price', clear: { minPrice: '', maxPrice: '' } },
    minRating && { label: `${minRating}★ & up`, clear: { minRating: '' } },
    inStock && { label: 'In stock', clear: { inStock: '' } },
    featured && { label: 'Featured', clear: { featured: '' } },
    onSale && { label: 'On sale', clear: { onSale: '' } }
  ].filter(Boolean);

  return (
    <div className="container">
      <div className="shop-layout">
        <aside className={`card filters ${filtersOpen ? 'open' : ''}`} aria-label="Filters">
          <div className="filter-group">
            <h3>Category</h3>
            <ul className="filter-list">
              <li><button type="button" aria-pressed={!category} onClick={() => update({ category: '' })}>All categories</button></li>
              {categories.map((c) => (
                <li key={c._id}>
                  <button type="button" aria-pressed={category === c.slug} onClick={() => update({ category: c.slug })}>
                    {c.name} <span className="muted">{c.productCount}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="filter-group">
            <h3>Price</h3>
            <ul className="filter-list">
              {PRICE_RANGES.map(([min, max, label]) => (
                <li key={label}>
                  <button type="button" aria-pressed={minPrice === min && maxPrice === max} onClick={() => update({ minPrice: min, maxPrice: max })}>{label}</button>
                </li>
              ))}
            </ul>
          </div>
          <div className="filter-group">
            <h3>Customer rating</h3>
            <ul className="filter-list">
              {['4', '3'].map((r) => (
                <li key={r}>
                  <button type="button" aria-pressed={minRating === r} onClick={() => update({ minRating: minRating === r ? '' : r })}>
                    <span><Stars value={Number(r)} /> &amp; up</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="filter-group">
            <label className="check"><input type="checkbox" checked={inStock} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} /> In stock only</label>
            <label className="check mt-1"><input type="checkbox" checked={featured} onChange={(e) => update({ featured: e.target.checked ? 'true' : '' })} /> Featured only</label>
            <label className="check mt-1"><input type="checkbox" checked={onSale} onChange={(e) => update({ onSale: e.target.checked ? 'true' : '' })} /> On sale only</label>
          </div>
        </aside>

        <section aria-labelledby="shop-title">
          <div className="shop-toolbar">
            <div>
              <h1 id="shop-title" style={{ fontSize: 24, margin: 0 }}>{title}</h1>
              <p className="muted mb-0">{data.products ? `${data.total} product${data.total === 1 ? '' : 's'}` : 'Loading…'}</p>
            </div>
            <div className="row">
              <button type="button" className="btn btn-outline filter-toggle" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}>
                <FiFilter aria-hidden="true" /> Filters
              </button>
              <label htmlFor="sort" className="sr-only">Sort by</label>
              <select id="sort" className="select" value={sort} onChange={(e) => update({ sort: e.target.value })}>
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          {activeChips.length > 0 && (
            <div className="chips mb-2">
              {activeChips.map((c) => (
                <button type="button" key={c.label} className="chip" onClick={() => update(c.clear)} aria-label={`Remove filter ${c.label}`}>
                  {c.label} <FiX aria-hidden="true" />
                </button>
              ))}
              <button type="button" className="chip" onClick={() => setParams({})}>Clear all</button>
            </div>
          )}
          <ProductGrid products={data.products} skeletons={6} empty="No products match these filters. Try removing a filter." />
          <Pagination page={page} totalPages={data.totalPages} onChange={(p) => update({ page: String(p) })} />
        </section>
      </div>
    </div>
  );
}
