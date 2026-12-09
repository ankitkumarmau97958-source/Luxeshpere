import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FiHeart, FiShoppingCart, FiTrash2, FiZap } from 'react-icons/fi';
import { FaHeart, FaStar } from 'react-icons/fa';
import { MdLocalShipping, MdAssignmentReturn, MdVerifiedUser, MdPayments, MdWorkspacePremium } from 'react-icons/md';
import api, { errorMessage } from '../utils/api';
import { formatPrice, formatDate } from '../utils/format';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Stars from '../components/Stars';
import Spinner from '../components/Spinner';
import Stage3D from '../components/Stage3D';
import ProductImage from '../components/ProductImage';
import Empty from '../components/Empty';
import ProductQuestions from '../components/ProductQuestions';
import NotifyMe from '../components/NotifyMe';
import RecentlyViewed from '../components/RecentlyViewed';
import { imgUrl } from '../utils/images';
import { addRecentlyViewed } from '../utils/recent';

function ReviewForm({ product, existing, onSaved }) {
  const [rating, setRating] = useState(existing?.rating || 0);
  const [comment, setComment] = useState(existing?.comment || '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { notify } = useToast();

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return setError('Please choose a star rating.');
    if (!comment.trim()) return setError('Please write a short review.');
    setBusy(true);
    setError('');
    try {
      await api.post(`/products/${product._id}/reviews`, { rating, comment });
      notify(existing ? 'Review updated' : 'Thanks for your review!');
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card mt-2" aria-labelledby="review-form-title">
      <h3 id="review-form-title">{existing ? 'Update your review' : 'Write a review'}</h3>
      <div className="field">
        <span className="label" id="rating-label">Your rating</span>
        <div className="rating-input" role="radiogroup" aria-labelledby="rating-label">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= rating ? 'on' : ''} onClick={() => setRating(n)}>
              <FaStar aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="review-comment">Your review</label>
        <textarea id="review-comment" className="textarea" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder="What did you like or dislike?" />
      </div>
      {error && <div className="error-text" role="alert">{error}</div>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Submit review'}</button>
    </form>
  );
}

export default function ProductPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { add, items } = useCart();
  const { has, toggle } = useWishlist();
  const { user } = useAuth();
  const { notify } = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);

  const load = () =>
    api
      .get(`/products/${slug}`)
      .then((r) => {
        setData(r.data);
        addRecentlyViewed(r.data.product);
        document.title = `${r.data.product.name} | LuxeSphere`;
      })
      .catch((err) => setError(err.response?.status === 404 ? 'notfound' : errorMessage(err)));

  useEffect(() => {
    setData(null);
    setError('');
    setActive(0);
    setQty(1);
    load();
  }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error === 'notfound') {
    return (
      <div className="container"><Empty title="Product not found"><Link to="/shop" className="btn btn-primary">Back to shop</Link></Empty></div>
    );
  }
  if (error) return <div className="container mt-3"><div className="error-text" role="alert">{error}</div></div>;
  if (!data) return <Spinner />;

  const { product, related } = data;
  const inCart = items.find((i) => i._id === product._id)?.quantity || 0;
  const maxQty = Math.max(0, product.countInStock - inCart);
  const myReview = user && product.reviews.find((r) => r.user === user.id);
  const wished = has(product._id);

  const addToCart = (goToCheckout) => {
    add(product, qty);
    if (goToCheckout) navigate('/cart');
    else notify(`Added ${qty} × "${product.name}" to cart`);
    setQty(1);
  };

  const deleteReview = async (id) => {
    try {
      await api.delete(`/products/${product._id}/reviews/${id}`);
      notify('Review deleted');
      load();
    } catch (err) {
      notify(errorMessage(err), 'error');
    }
  };

  const stockLabel = product.countInStock === 0
    ? <span className="stock-out">Out of stock</span>
    : product.countInStock < 5
      ? <span className="stock-low">Only {product.countInStock} left — order soon</span>
      : <span className="stock-ok">In stock · ready to ship</span>;

  // Headline: first half of the name in white, the rest in gold.
  const words = product.name.split(/\s+/);
  const cut = words.length > 1 ? Math.ceil(words.length / 2) : words.length;
  const head = words.slice(0, cut).join(' ');
  const tail = words.slice(cut).join(' ');
  const summary = (product.description || '').split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').slice(0, 220);
  const counts = [5, 4, 3, 2, 1].map((n) => ({ n, c: product.reviews.filter((r) => r.rating === n).length }));

  return (
    <>
      <section className="lx-pdp-hero" aria-labelledby="pdp-title">
        {product.images[0] && <div className="bg" style={{ backgroundImage: `url("${product.images[0]}")` }} aria-hidden="true" />}
        <div className="container">
          <div>
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <Link to="/">Home</Link> / <Link to="/shop">Shop</Link> /
              {product.category && <><Link to={`/shop?category=${product.category.slug}`}>{product.category.name}</Link> /</>}
              <span aria-current="page">{product.name}</span>
            </nav>
            <p className="kicker">
              {product.brand ? `${product.brand}.` : 'LuxeSphere.'}<br />
              {product.category ? `${product.category.name}.` : 'Premium.'}
            </p>
            <h1 id="pdp-title">{head}{tail && <span className="gold-text">{tail}</span>}</h1>
            <hr className="lx-rule" />
            {summary && <p className="summary-text">{summary}</p>}
            <div className="rating-line">
              <Stars value={product.rating} size={16} />
              <a href="#reviews">{product.numReviews ? `${product.rating} · ${product.numReviews} review${product.numReviews > 1 ? 's' : ''}` : 'No reviews yet'}</a>
              <span aria-hidden="true">·</span> {stockLabel}
            </div>
            <div className="lx-pdp-price">
              <span className="now gold-text">{formatPrice(product.finalPrice)}</span>
              {product.discount > 0 && (
                <>
                  <span className="was">{formatPrice(product.price)}</span>
                  <span className="lx-save-chip">Save {formatPrice(product.price - product.finalPrice)} ({product.discount}% off)</span>
                </>
              )}
            </div>
            <p className="tax">Inclusive of all taxes</p>

            {product.countInStock > 0 && (
              <div className="lx-buy">
                <div className="qty" role="group" aria-label="Quantity">
                  <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="Decrease quantity">−</button>
                  <output aria-live="polite">{qty}</output>
                  <button type="button" onClick={() => setQty(Math.min(maxQty, qty + 1))} disabled={qty >= maxQty} aria-label="Increase quantity">+</button>
                </div>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => addToCart(false)} disabled={maxQty === 0}>
                  <FiShoppingCart aria-hidden="true" /> {maxQty === 0 ? 'All stock in cart' : 'Add to cart'}
                </button>
                <button type="button" className="lx-play" onClick={() => addToCart(true)} disabled={maxQty === 0}>
                  <span className="circle"><FiZap aria-hidden="true" /></span> Buy now
                </button>
              </div>
            )}
            {product.countInStock === 0 && <NotifyMe productId={product._id} slug={slug} />}
            <button type="button" className="btn btn-ghost wish-link" onClick={() => toggle(product)} aria-pressed={wished}>
              {wished ? <FaHeart color="#f87171" aria-hidden="true" /> : <FiHeart aria-hidden="true" />} {wished ? 'Saved to wishlist' : 'Add to wishlist'}
            </button>
            {inCart > 0 && <p className="alert-info">You have {inCart} in your cart. <Link to="/cart">View cart</Link></p>}
          </div>

          <div>
            <Stage3D className="lx-pdp-stage" max={10}>
              {product.images[active]
                ? <img key={active} className="hero-product" src={imgUrl(product.images[active], 1000)} alt={product.name} />
                : <ProductImage alt={product.name} />}
            </Stage3D>
            {product.images.length > 1 && (
              <div className="lx-thumbs">
                {product.images.map((src, i) => (
                  <button type="button" key={src} aria-current={i === active} aria-label={`Show image ${i + 1}`} onClick={() => setActive(i)}>
                    <img src={imgUrl(src, 160)} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="container">
        <div className="lx-features">
          <div><MdLocalShipping aria-hidden="true" /><p className="mb-0"><b>Free delivery</b><span>On orders over ₹999, across India.</span></p></div>
          <div><MdAssignmentReturn aria-hidden="true" /><p className="mb-0"><b>7-day returns</b><span>Changed your mind? Send it back.</span></p></div>
          <div><MdVerifiedUser aria-hidden="true" /><p className="mb-0"><b>Secure checkout</b><span>Prices are checked on our server.</span></p></div>
          <div><MdPayments aria-hidden="true" /><p className="mb-0"><b>Pay on delivery</b><span>Cash or UPI at your door.</span></p></div>
        </div>

        <section className="section" aria-labelledby="details-title">
          <div className="lx-center-head">
            <span className="eyebrow">The details</span>
            <h2 id="details-title" className="lx-title">Crafted. Tested. <span className="gold-text">Trusted.</span></h2>
          </div>
          <div className="lx-detail-grid">
            <div className="card">
              <h3>About this item</h3>
              <p className="mb-0" style={{ whiteSpace: 'pre-line' }}>{product.description || 'No description has been added for this product yet.'}</p>
            </div>
            <div className="card">
              <h3>Specifications</h3>
              <ul className="lx-specs">
                {product.brand && <li><span>Brand</span><span>{product.brand}</span></li>}
                {product.category && <li><span>Category</span><span>{product.category.name}</span></li>}
                <li><span>Price</span><span>{formatPrice(product.finalPrice)}</span></li>
                {product.discount > 0 && <li><span>Discount</span><span>{product.discount}% off</span></li>}
                <li><span>Availability</span><span>{product.countInStock > 0 ? `${product.countInStock} in stock` : 'Out of stock'}</span></li>
                <li><span>Rating</span><span>{product.numReviews ? `${product.rating} / 5` : '—'}</span></li>
              </ul>
            </div>
          </div>
        </section>

        <section id="reviews" className="section" aria-labelledby="reviews-title">
          <div className="lx-center-head">
            <span className="eyebrow">Real buyers</span>
            <h2 id="reviews-title" className="lx-title">Customer <span className="gold-text">reviews</span></h2>
          </div>
          <div className="card">
            {product.reviews.length > 0 && (
              <div className="lx-rating-summary">
                <div className="big">
                  <b className="gold-text">{product.rating.toFixed(1)}</b>
                  <Stars value={product.rating} size={16} />
                  <small>{product.numReviews} review{product.numReviews > 1 ? 's' : ''}</small>
                </div>
                <div className="lx-bars" aria-label="Rating breakdown">
                  {counts.map(({ n, c }) => (
                    <div key={n}>
                      <span>{n}★</span>
                      <span className="track"><span className="fill" style={{ display: 'block', width: `${(c / product.reviews.length) * 100}%` }} /></span>
                      <span>{c}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {product.reviews.length === 0 && <p className="muted mb-0">No reviews yet. Be the first to share your thoughts.</p>}
            {product.reviews.map((r) => (
              <article className="review" key={r._id}>
                <div className="row between">
                  <div className="row"><strong>{r.name}</strong><Stars value={r.rating} /></div>
                  <div className="row">
                    <span className="muted" style={{ fontSize: 13 }}>{formatDate(r.createdAt)}</span>
                    {user && (user.id === r.user || user.role === 'admin') && (
                      <button type="button" className="icon-btn danger" aria-label={`Delete review by ${r.name}`} onClick={() => deleteReview(r._id)}><FiTrash2 /></button>
                    )}
                  </div>
                </div>
                <p className="mb-0 mt-1">{r.comment}</p>
              </article>
            ))}
          </div>
          {user ? (
            <ReviewForm key={myReview?._id || 'new'} product={product} existing={myReview} onSaved={load} />
          ) : (
            <p className="mt-2"><Link to="/login" state={{ from: `/product/${slug}` }}>Sign in</Link> to write a review.</p>
          )}
        </section>

        <ProductQuestions productId={product._id} slug={slug} />

        {related.length > 0 && (
          <section className="section" aria-labelledby="related-title">
            <div className="lx-center-head">
              <span className="eyebrow">You may also like</span>
              <h2 id="related-title" className="lx-title">Complete <span className="gold-text">the look</span></h2>
            </div>
            <div className="lx-showcase">
              {related.slice(0, 4).map((p) => (
                <Link to={`/product/${p.slug}`} className="lx-show-card" key={p._id}>
                  <ProductImage src={p.images?.[0]} alt="" />
                  <span className="overlay">
                    <span className="row"><MdWorkspacePremium aria-hidden="true" /><b>{p.name}</b></span>
                    <span className="p">{formatPrice(p.finalPrice ?? p.price)}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <RecentlyViewed excludeId={product._id} />
      </div>
    </>
  );
}
