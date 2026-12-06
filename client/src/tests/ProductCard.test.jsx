import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ProductCard from '../components/ProductCard';

const product = {
  _id: 'p1', name: 'Smart Watch', slug: 'smart-watch', brand: 'Luxe', price: 2000, discount: 25,
  finalPrice: 1500, countInStock: 4, rating: 4.3, numReviews: 12, images: ['w.jpg']
};

const renderCard = (props) =>
  render(
    <MemoryRouter>
      <ProductCard product={product} onAddToCart={vi.fn()} onToggleWishlist={vi.fn()} {...props} />
    </MemoryRouter>
  );

describe('<ProductCard />', () => {
  it('shows name, brand, discounted price, old price and discount badge', () => {
    renderCard();
    expect(screen.getByText('Smart Watch')).toBeInTheDocument();
    expect(screen.getByText('Luxe')).toBeInTheDocument();
    expect(screen.getByText('₹1,500')).toBeInTheDocument();
    expect(screen.getByText('₹2,000')).toBeInTheDocument();
    expect(screen.getByText('25% OFF')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /smart watch/i })).toHaveAttribute('href', '/product/smart-watch');
  });

  it('calls onAddToCart with the product', async () => {
    const onAddToCart = vi.fn();
    renderCard({ onAddToCart });
    await userEvent.click(screen.getByRole('button', { name: /add to cart/i }));
    expect(onAddToCart).toHaveBeenCalledWith(product);
  });

  it('disables the button when out of stock', () => {
    renderCard({ product: { ...product, countInStock: 0 } });
    expect(screen.getByRole('button', { name: /out of stock/i })).toBeDisabled();
  });

  it('toggles wishlist with an accessible label reflecting state', async () => {
    const onToggleWishlist = vi.fn();
    renderCard({ onToggleWishlist, wishlisted: true });
    const btn = screen.getByRole('button', { name: /remove from wishlist/i });
    await userEvent.click(btn);
    expect(onToggleWishlist).toHaveBeenCalledWith(product);
  });
});
