import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiHeart } from 'react-icons/fi';
import api from '../utils/api';
import { useWishlist } from '../context/WishlistContext';
import ProductGrid from '../components/ProductGrid';
import Empty from '../components/Empty';

export default function Wishlist() {
  const { ids } = useWishlist();
  const [products, setProducts] = useState(null);

  useEffect(() => { document.title = 'Wishlist | LuxeSphere'; }, []);
  useEffect(() => {
    api.get('/wishlist').then((r) => setProducts(r.data.wishlist)).catch(() => setProducts([]));
  }, [ids.length]);

  return (
    <div className="container">
      <div className="page-title mt-3"><h1>My wishlist</h1>{products && <span className="muted">{products.length} saved</span>}</div>
      {products && products.length === 0 ? (
        <Empty icon={FiHeart} title="Your wishlist is empty">
          <p>Tap the heart on any product to save it for later.</p>
          <Link to="/shop" className="btn btn-primary">Browse products</Link>
        </Empty>
      ) : (
        <ProductGrid products={products} skeletons={4} />
      )}
    </div>
  );
}
