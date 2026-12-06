import { useEffect, useState } from 'react';
import { getRecentlyViewed } from '../utils/recent';
import ProductGrid from './ProductGrid';

// Products this browser looked at recently (excluding the one on screen).
export default function RecentlyViewed({ excludeId, limit = 4 }) {
  const [items, setItems] = useState([]);
  useEffect(() => { setItems(getRecentlyViewed(excludeId).slice(0, limit)); }, [excludeId, limit]);
  if (items.length === 0) return null;
  return (
    <section className="section" aria-labelledby="recent-title">
      <h2 id="recent-title">Recently viewed</h2>
      <ProductGrid products={items} />
    </section>
  );
}
