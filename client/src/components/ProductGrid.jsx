import ProductCard from './ProductCard';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useToast } from '../context/ToastContext';

// Grid of product cards wired to cart & wishlist. `products === null` shows loading skeletons.
export default function ProductGrid({ products, skeletons = 8, empty = 'No products found.' }) {
  const { add } = useCart();
  const { has, toggle } = useWishlist();
  const { notify } = useToast();

  if (products === null || products === undefined) {
    return (
      <div className="product-grid" aria-busy="true" aria-label="Loading products">
        {Array.from({ length: skeletons }, (_, i) => <div key={i} className="skeleton" style={{ height: 340 }} />)}
      </div>
    );
  }
  if (products.length === 0) return <p className="empty">{empty}</p>;

  return (
    <div className="product-grid">
      {products.map((p) => (
        <ProductCard
          key={p._id}
          product={p}
          wishlisted={has(p._id)}
          onToggleWishlist={toggle}
          onAddToCart={(prod) => {
            add(prod, 1);
            notify(`Added "${prod.name}" to cart`);
          }}
        />
      ))}
    </div>
  );
}
