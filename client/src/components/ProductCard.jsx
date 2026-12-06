import { Link } from 'react-router-dom';
import { FiHeart, FiShoppingCart } from 'react-icons/fi';
import { FaHeart, FaStar } from 'react-icons/fa';
import { formatPrice } from '../utils/format';
import ProductImage from './ProductImage';

const NEW_FOR_MS = 21 * 24 * 60 * 60 * 1000; // "NEW" badge for 3 weeks after listing

export default function ProductCard({ product, onAddToCart, onToggleWishlist, wishlisted = false }) {
  const p = product;
  const out = p.countInStock <= 0;
  const isNew = !p.discount && p.createdAt && Date.now() - new Date(p.createdAt).getTime() < NEW_FOR_MS;
  return (
    <article className="product-card">
      <div className="img">
        <ProductImage src={p.images?.[0]} alt="" />
        {p.discount > 0 && <span className="discount-badge">{p.discount}% OFF</span>}
        {isNew && <span className="new-badge">NEW</span>}
        {out && <span className="oos-badge">Out of stock</span>}
      </div>
      <button
        type="button"
        className={`wish ${wishlisted ? 'on' : ''}`}
        aria-label={wishlisted ? `Remove from wishlist: ${p.name}` : `Add to wishlist: ${p.name}`}
        aria-pressed={wishlisted}
        onClick={() => onToggleWishlist(p)}
      >
        {wishlisted ? <FaHeart /> : <FiHeart />}
      </button>
      <div className="info">
        {p.brand && <span className="brand-name">{p.brand}</span>}
        <h3><Link to={`/product/${p.slug}`}>{p.name}</Link></h3>
        {p.rating > 0 && (
          <span className="rating">
            <FaStar className="stars" aria-hidden="true" /> {p.rating}
            {p.numReviews > 0 && <span>({p.numReviews})</span>}
          </span>
        )}
        <div className="price-row">
          <span className="price">{formatPrice(p.finalPrice ?? p.price)}</span>
          {p.discount > 0 && <span className="old-price">{formatPrice(p.price)}</span>}
        </div>
        <button type="button" className="btn btn-primary btn-sm btn-block" disabled={out} onClick={() => onAddToCart(p)}>
          {out ? 'Out of stock' : <><FiShoppingCart aria-hidden="true" /> Add to cart</>}
        </button>
      </div>
    </article>
  );
}
