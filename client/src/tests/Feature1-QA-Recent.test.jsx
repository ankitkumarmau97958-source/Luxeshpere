import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../utils/api', () => {
  const api = { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() };
  return { default: api, errorMessage: (e, f) => e?.response?.data?.message || f || 'Error' };
});

import api from '../utils/api';
import { addRecentlyViewed, getRecentlyViewed } from '../utils/recent';
import ProductQuestions from '../components/ProductQuestions';
import AdminQuestions from '../pages/admin/Questions';
import { ToastProvider } from '../context/ToastContext';
import { AuthContext } from '../context/AuthContext';

const p = (n, extra = {}) => ({ _id: `p${n}`, slug: `prod-${n}`, name: `Product ${n}`, images: [`/img${n}.jpg`], price: 100 * n, finalPrice: 100 * n, discount: 0, rating: 4, numReviews: 2, countInStock: 3, brand: 'B', reviews: [{ big: 'x' }], description: 'long', ...extra });

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

describe('Recently viewed (localStorage)', () => {
  it('stores newest first, de-duplicates and keeps at most 12 lightweight entries', () => {
    for (let i = 1; i <= 14; i += 1) addRecentlyViewed(p(i));
    addRecentlyViewed(p(5));
    const list = getRecentlyViewed();
    expect(list).toHaveLength(12);
    expect(list[0]._id).toBe('p5');
    expect(list.filter((x) => x._id === 'p5')).toHaveLength(1);
    expect(list[0].reviews).toBeUndefined();
    expect(list[0].description).toBeUndefined();
    expect(list[0]).toMatchObject({ slug: 'prod-5', name: 'Product 5', finalPrice: 500 });
  });

  it('can exclude the product currently open and survives corrupted storage', () => {
    addRecentlyViewed(p(1));
    addRecentlyViewed(p(2));
    expect(getRecentlyViewed('p2').map((x) => x._id)).toEqual(['p1']);
    localStorage.setItem('recentlyViewed', '{not json');
    expect(getRecentlyViewed()).toEqual([]);
  });
});

const renderQA = (user) =>
  render(
    <AuthContext.Provider value={{ user, ready: true }}>
      <ToastProvider>
        <MemoryRouter><ProductQuestions productId="p1" slug="prod-1" /></MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>
  );

describe('<ProductQuestions />', () => {
  it('lists answered questions and asks guests to sign in', async () => {
    api.get.mockResolvedValue({ data: { questions: [{ _id: 'q1', question: 'Is it waterproof?', answer: 'Yes, IP68.', name: 'Riya', createdAt: '2026-01-01' }] } });
    renderQA(null);
    expect(await screen.findByText('Is it waterproof?')).toBeInTheDocument();
    expect(screen.getByText('Yes, IP68.')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/products/p1/questions');
    expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/your question/i)).not.toBeInTheDocument();
  });

  it('lets a signed-in shopper ask a question, shown as awaiting an answer', async () => {
    api.get.mockResolvedValue({ data: { questions: [] } });
    api.post.mockResolvedValue({ data: { question: { _id: 'q2', question: 'Does it have a charger?', answer: '', name: 'Me', user: 'u1', createdAt: '2026-01-02' } } });
    renderQA({ id: 'u1', name: 'Me', role: 'customer' });
    expect(await screen.findByText(/no questions yet/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /post question/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/at least 5/i);
    await userEvent.type(screen.getByLabelText(/your question/i), 'Does it have a charger?');
    await userEvent.click(screen.getByRole('button', { name: /post question/i }));
    expect(api.post).toHaveBeenCalledWith('/products/p1/questions', { question: 'Does it have a charger?' });
    expect(await screen.findByText('Does it have a charger?')).toBeInTheDocument();
    expect(screen.getByText(/awaiting answer/i)).toBeInTheDocument();
  });
});

describe('Admin questions page', () => {
  it('shows unanswered questions and posts an answer', async () => {
    api.get.mockResolvedValue({ data: { questions: [{ _id: 'q1', question: 'Is the strap leather?', answer: '', name: 'Riya', createdAt: '2026-01-01', product: { _id: 'p1', name: 'Watch', slug: 'watch', images: [] } }] } });
    api.put.mockResolvedValue({ data: { question: { _id: 'q1', answer: 'Yes.' } } });
    render(<ToastProvider><MemoryRouter><AdminQuestions /></MemoryRouter></ToastProvider>);
    expect(await screen.findByText('Is the strap leather?')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/questions?status=unanswered');
    expect(screen.getByRole('link', { name: 'Watch' })).toHaveAttribute('href', '/product/watch');
    await userEvent.type(screen.getByLabelText(/answer to: is the strap leather/i), 'Yes.');
    await userEvent.click(screen.getByRole('button', { name: /post answer/i }));
    expect(api.put).toHaveBeenCalledWith('/questions/q1/answer', { answer: 'Yes.' });
  });
});
