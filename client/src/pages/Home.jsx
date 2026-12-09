import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowRight, FiGrid } from 'react-icons/fi';
import { MdLocalShipping, MdAssignmentReturn, MdPayments, MdInventory2 } from 'react-icons/md';
import api from '../utils/api';
import { formatPrice } from '../utils/format';
import ProductGrid from '../components/ProductGrid';
import ProductImage from '../components/ProductImage';
import Stage3D from '../components/Stage3D';
import Stars from '../components/Stars';
import { HERO_PERKS } from '../components/StoreLayout';
import RecentlyViewed from '../components/RecentlyViewed';
import { imgUrl } from '../utils/images';

const pad = (n) => String(n).padStart(2, '0');

// Time left until local midnight, when "today's picks" rotate.
function useUntilMidnight() {
  const calc = () => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(24, 0, 0, 0);
    const s = Math.max(0, Math.floor((end - now) / 1000));
    return { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
  };
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    const t = setInterval(() => setLeft(calc()), 1000);
    return () => clearInterval(t);
  }, []);
  return left;
}

// Picks `n` items from the list, starting at an offset that changes once a day.
const dailyPicks = (list, n) => {
  if (list.length <= n) return list;
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const start = (day * n) % list.length;
  return Array.from({ length: n }, (_, i) => list[(start + i) % list.length]);
};

function Hero({ spotlight }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const items = spotlight || [];
  const current = items[i % (items.length || 1)];

  useEffect(() => {
    if (paused || items.length < 2) return undefined;
    const t = setInterval(() => setI((v) => (v + 1) % items.length), 5000);
    return () => clearInterval(t);
  }, [paused, items.length]);

  return (
    <section className="lx-hero" aria-labelledby="hero-title">
      <div className="container">
        <div>
          <span className="lx-pill">✦ The luxe collection</span>
          <h1 id="hero-title">Upgrade to <span className="gold-text">pure luxury</span></h1>
          <p className="lead">Flagship phones, statement watches, designer bags and home essentials, hand-picked for people who refuse to settle.</p>
          <ul className="lx-hero-perks" style={{ listStyle: 'none', padding: 0 }}>
            {HERO_PERKS.map(({ icon: Icon, label }) => (
              <li className="lx-hero-perk" key={label.join(' ')}>
                <span className="ic"><Icon aria-hidden="true" /></span>
                <span>{label[0]}<br />{label[1]}</span>
              </li>
            ))}
          </ul>
          <div className="actions">
            <Link to="/shop" className="btn btn-primary btn-lg">Shop now <FiArrowRight aria-hidden="true" /></Link>
            <Link to="/shop?featured=true" className="btn btn-outline btn-lg">Explore featured</Link>
          </div>
          <p className="hint">New here? Use code <strong>WELCOME10</strong> for 10% off your first order.</p>
        </div>

        <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <Stage3D
            overlay={
              <>
                {current && (
                  <div className="lx-spot-card">
                    <small>Spotlight</small>
                    <strong><Link to={`/product/${current.slug}`}>{current.name}</Link></strong>
                    <span className="p">{formatPrice(current.finalPrice ?? current.price)}</span>
                  </div>
                )}
                {items.length > 1 && (
                  <div className="lx-dots" role="group" aria-label="Spotlight products">
                    {items.map((p, n) => (
                      <button type="button" key={p._id} aria-label={`Show ${p.name}`} aria-current={n === i % items.length} onClick={() => setI(n)} />
                    ))}
                  </div>
                )}
              </>
            }
          >
            {current && <img key={current._id} className="hero-product" src={imgUrl(current.images?.[0], 900)} alt={current.name} />}
          </Stage3D>
        </div>
      </div>
    </section>
  );
}

function Stats({ total, categories }) {
  const stats = [
    { icon: MdInventory2, title: total ? `${total}+ products` : 'Curated catalogue', text: 'Hand-picked & genuine' },
    { icon: FiGrid, title: categories ? `${categories} categories` : 'Every category', text: 'Tech, fashion & home' },
    { icon: MdLocalShipping, title: 'Free delivery', text: 'On orders over ₹999' },
    { icon: MdPayments, title: 'Pay on delivery', text: 'Cash or UPI at your door' }
  ];
  return (
    <div className="container lx-stats">
      <div className="lx-stats-panel">
        {stats.map(({ icon: Icon, title, text }) => (
          <div className="lx-stat" key={text}>
            <span className="ic"><Icon aria-hidden="true" /></span>
            <div><b>{title}</b><span>{text}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}

function DealBanner({ deals }) {
  const { h, m, s } = useUntilMidnight();
  if (!deals || deals.length === 0) return null;
  const best = Math.max(...deals.map((d) => d.discount || 0));
  const picks = dailyPicks(deals, 3);
  return (
    <section className="section" aria-labelledby="deal-title">
      <div className="lx-deal">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <span className="eyebrow">Limited time offer</span>
          <h2 id="deal-title">Save up to <span className="gold-text">{best}%</span></h2>
          <p>Big savings on top luxury picks. Today's three picks change at midnight.</p>
          <div className="lx-countdown" role="timer" aria-label={`Today's picks change in ${h} hours ${m} minutes`}>
            <div><b>{pad(h)}</b><span>HRS</span></div>
            <div><b>{pad(m)}</b><span>MIN</span></div>
            <div><b>{pad(s)}</b><span>SEC</span></div>
          </div>
          <Link to="/shop?onSale=true&sort=discount" className="btn btn-primary btn-lg">Shop deals <FiArrowRight aria-hidden="true" /></Link>
        </div>
        <div className="lx-deal-art">
          {picks.map((p) => (
            <Link to={`/product/${p.slug}`} key={p._id} aria-label={`${p.name}, ${p.discount}% off`}>
              <span className="tag">-{p.discount}%</span>
              <ProductImage src={p.images?.[0]} alt="" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials({ reviews }) {
  if (!reviews || reviews.length === 0) return null;
  return (
    <section className="section" aria-labelledby="rev-title">
      <div className="section-head"><h2 id="rev-title">What our customers say</h2></div>
      <div className="lx-reviews">
        {reviews.map((r) => (
          <figure className="lx-review" key={r._id} style={{ margin: 0 }}>
            <span className="quote" aria-hidden="true">“</span>
            <Stars value={r.rating} />
            <blockquote style={{ margin: 0 }}><p>{r.comment}</p></blockquote>
            <figcaption className="who">
              <span className="avatar" aria-hidden="true">{r.name?.[0]?.toUpperCase()}</span>
              <span>
                <strong>{r.name}</strong>
                <small>Verified buyer · <Link to={`/product/${r.product.slug}`}>{r.product.name}</Link></small>
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState(null);
  const [popular, setPopular] = useState(null);
  const [newest, setNewest] = useState(null);
  const [deals, setDeals] = useState(null);
  const [reviews, setReviews] = useState(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    document.title = 'LuxeSphere — Live in luxury';
    api.get('/categories').then((r) => setCategories(r.data.categories)).catch(() => setCategories([]));
    api.get('/products?featured=true&limit=8').then((r) => setFeatured(r.data.products)).catch(() => setFeatured([]));
    api.get('/products?sort=popular&limit=8').then((r) => setPopular(r.data.products)).catch(() => setPopular([]));
    api.get('/products?sort=newest&limit=4').then((r) => { setNewest(r.data.products); setTotal(r.data.total || 0); }).catch(() => setNewest([]));
    api.get('/products?onSale=true&sort=discount&limit=12').then((r) => setDeals(r.data.products)).catch(() => setDeals([]));
    api.get('/products/reviews/latest?limit=3').then((r) => setReviews(r.data.reviews)).catch(() => setReviews([]));
  }, []);

  const spotlight = (featured || []).filter((p) => p.images?.length).slice(0, 5);

  return (
    <>
      <Hero spotlight={spotlight} />
      <Stats total={total} categories={categories.length} />

      <div className="container">
        {categories.length > 0 && (
          <section className="section" aria-labelledby="cat-title">
            <div className="section-head">
              <h2 id="cat-title">Shop by category</h2>
              <Link to="/shop">View all <FiArrowRight aria-hidden="true" /></Link>
            </div>
            <div className="lx-cats">
              {categories.map((c) => (
                <Link to={`/shop?category=${c.slug}`} className="lx-cat" key={c._id}>
                  <span className="thumb3d">
                    {c.image ? <img src={imgUrl(c.image, 200)} alt="" loading="lazy" /> : <strong className="gold-text" style={{ fontSize: 32 }}>{c.name[0]}</strong>}
                  </span>
                  <strong>{c.name}</strong>
                  <span>{c.productCount} products</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="section" aria-labelledby="feat-title">
          <div className="section-head">
            <h2 id="feat-title">Featured products</h2>
            <Link to="/shop?featured=true">View all <FiArrowRight aria-hidden="true" /></Link>
          </div>
          <ProductGrid products={featured} />
        </section>

        <DealBanner deals={deals} />

        <section className="section" aria-labelledby="pop-title">
          <div className="section-head">
            <h2 id="pop-title">Best sellers</h2>
            <Link to="/shop?sort=popular">View all <FiArrowRight aria-hidden="true" /></Link>
          </div>
          <ProductGrid products={popular} />
        </section>

        <section className="section" aria-labelledby="new-title">
          <div className="section-head">
            <h2 id="new-title">Just arrived</h2>
            <Link to="/shop?sort=newest">View all <FiArrowRight aria-hidden="true" /></Link>
          </div>
          <ProductGrid products={newest} skeletons={4} />
        </section>

        <Testimonials reviews={reviews} />
        <RecentlyViewed />

        <p className="lx-divider-title" aria-hidden="true">Live in luxury</p>
        <div className="row wrap" style={{ justifyContent: 'center', gap: 28, color: 'var(--muted)' }}>
          <span className="row"><MdAssignmentReturn className="stars" aria-hidden="true" /> 7-day easy returns</span>
          <span className="row"><MdLocalShipping className="stars" aria-hidden="true" /> Free delivery over ₹999</span>
          <span className="row"><MdPayments className="stars" aria-hidden="true" /> Cash / UPI on delivery</span>
        </div>
      </div>
    </>
  );
}
