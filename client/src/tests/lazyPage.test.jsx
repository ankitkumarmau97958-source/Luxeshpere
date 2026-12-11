import { Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import lazyPage from '../utils/lazyPage';
import ErrorBoundary from '../components/ErrorBoundary';

describe('lazyPage + ErrorBoundary', () => {
  const reload = vi.fn();
  beforeEach(() => {
    sessionStorage.clear();
    reload.mockReset();
    Object.defineProperty(window, 'location', { configurable: true, value: { ...window.location, reload } });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('reloads once when a page file from an old deploy is missing', async () => {
    const Page = lazyPage(() => Promise.reject(new Error('Failed to fetch dynamically imported module')));
    render(<ErrorBoundary><Suspense fallback={<p>loading</p>}><Page /></Suspense></ErrorBoundary>);
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(screen.getByText('loading')).toBeInTheDocument();
  });

  it('shows a friendly error (not a blank page) if it still fails after the reload', async () => {
    sessionStorage.setItem('luxe:reloadedForUpdate', '1');
    const Page = lazyPage(() => Promise.reject(new Error('gone')));
    render(<ErrorBoundary><Suspense fallback={<p>loading</p>}><Page /></Suspense></ErrorBoundary>);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it('loads normally and clears the reload flag', async () => {
    sessionStorage.setItem('luxe:reloadedForUpdate', '1');
    const Page = lazyPage(() => Promise.resolve({ default: () => <p>checkout page</p> }));
    render(<Suspense fallback={<p>loading</p>}><Page /></Suspense>);
    expect(await screen.findByText('checkout page')).toBeInTheDocument();
    expect(sessionStorage.getItem('luxe:reloadedForUpdate')).toBeNull();
  });
});
