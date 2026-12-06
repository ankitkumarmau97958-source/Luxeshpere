import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { FiSearch, FiShoppingCart, FiHeart, FiUser, FiLogOut, FiPackage, FiGrid } from 'react-icons/fi';
import { IoMoon, IoSunny } from 'react-icons/io5';
import { MdLocalShipping, MdVerifiedUser, MdAssignmentReturn, MdSupportAgent, MdWorkspacePremium } from 'react-icons/md';
import { FiHeadphones } from 'react-icons/fi';
import logo from '../assets/logo.webp';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useTheme } from '../context/ThemeContext';
import api from '../utils/api';

function AccountMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, []);

  if (!user) {
    return (
      <Link to="/login" className="btn btn-primary btn-sm" style={{ marginLeft: 6 }}>
        <FiUser aria-hidden="true" /> Sign in
      </Link>
    );
  }

  return (
    <div className="dropdown" ref={ref}>
      <button type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label="Account menu" onClick={() => setOpen(!open)}>
        {user.avatar ? <img src={user.avatar} alt="" style={{ width: 30, height: 30, borderRadius: '50%' }} /> : <FiUser />}
      </button>
      {open && (
        <div className="dropdown-menu" role="menu">
          <div className="who">
            <strong>{user.name}</strong>
            <div className="muted">{user.email}</div>
          </div>
          {user.role === 'admin' && (
            <Link to="/admin" role="menuitem"><FiGrid aria-hidden="true" /> Admin dashboard</Link>
          )}
          <Link to="/account/orders" role="menuitem"><FiPackage aria-hidden="true" /> My orders</Link>
          <Link to="/wishlist" role="menuitem"><FiHeart aria-hidden="true" /> Wishlist</Link>
          <Link to="/account/profile" role="menuitem"><FiUser aria-hidden="true" /> Profile & addresses</Link>
          <button type="button" role="menuitem" onClick={() => { logout(); navigate('/'); }}>
            <FiLogOut aria-hidden="true" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function StoreHeader() {
  const { user } = useAuth();
  const { count } = useCart();
  const { ids } = useWishlist();
  const { theme, toggleTheme } = useTheme();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [categories, setCategories] = useState([]);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // NavLink ignores the query string, so "active" is worked out from ?category= here.
  const onShop = pathname === '/shop';
  const activeCat = params.get('category') || '';

  useEffect(() => {
    api.get('/categories').then((r) => setCategories(r.data.categories)).catch(() => {});
  }, []);
  useEffect(() => { setQ(params.get('q') || ''); }, [params]);

  const submit = (e) => {
    e.preventDefault();
    navigate(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop');
  };

  return (
    <>
    <div className="lx-topbar">
      <div className="container">
        <span><MdLocalShipping aria-hidden="true" />Free delivery on orders over ₹999 · New here? Use <strong>WELCOME10</strong></span>
        <span className="help"><FiHeadphones aria-hidden="true" />Need help? <a href="mailto:support@luxesphere.com">support@luxesphere.com</a></span>
      </div>
    </div>
    <header className="store-header">
      <div className="container store-header-inner">
        <Link to="/" className="brand" aria-label="LuxeSphere home">
          <img src={logo} alt="" />
          <span className="brand-text">
            <span className="brand-name gold-text">LUXESPHERE</span>
            <span className="brand-tag">LIVE IN LUXURY</span>
          </span>
        </Link>
        <nav aria-label="Main">
          <ul className="lx-mainnav">
            <li><NavLink to="/" end>Home</NavLink></li>
            <li><Link to="/shop" className={onShop && !params.toString() ? 'active' : ''}>Shop</Link></li>
            <li><Link to="/shop?onSale=true&sort=discount">Deals</Link></li>
            <li><Link to="/shop?sort=newest">New arrivals</Link></li>
            <li><Link to="/shop?sort=popular">Best sellers</Link></li>
          </ul>
        </nav>
        <form className="store-search" role="search" onSubmit={submit}>
          <label htmlFor="site-search" className="sr-only">Search products</label>
          <input id="site-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search luxury…" />
          <button type="submit" className="icon-btn" aria-label="Search"><FiSearch /></button>
        </form>
        <nav className="store-actions" aria-label="Account and cart">
          {user?.role === 'admin' && (
            <Link to="/admin" className="btn btn-outline btn-sm" style={{ marginRight: 4 }}>
              <FiGrid aria-hidden="true" /> Admin panel
            </Link>
          )}
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
            {theme === 'light' ? <IoMoon /> : <IoSunny />}
          </button>
          <Link to="/wishlist" className="icon-btn" aria-label={`Wishlist, ${ids.length} items`}>
            <FiHeart />
            {ids.length > 0 && <span className="count-badge" aria-hidden="true">{ids.length}</span>}
          </Link>
          <Link to="/cart" className="icon-btn" aria-label={`Cart, ${count} items`}>
            <FiShoppingCart />
            {count > 0 && <span className="count-badge" aria-hidden="true">{count}</span>}
          </Link>
          <AccountMenu />
        </nav>
      </div>
      <nav className="store-nav" aria-label="Categories">
        <ul className="container">
          <li><Link to="/shop" className={onShop && !activeCat ? 'active' : ''} aria-current={onShop && !activeCat ? 'page' : undefined}>All products</Link></li>
          {categories.map((c) => (
            <li key={c._id}><Link to={`/shop?category=${c.slug}`} className={onShop && activeCat === c.slug ? 'active' : ''} aria-current={onShop && activeCat === c.slug ? 'page' : undefined}>{c.name}</Link></li>
          ))}
        </ul>
      </nav>
    </header>
    </>
  );
}

export function StoreFooter() {
  return (
    <footer className="store-footer">
      <div className="container">
        <div className="cols">
          <div>
            <Link to="/" className="brand" aria-label="LuxeSphere">
              <img src={logo} alt="" />
              <span className="brand-text">
                <span className="brand-name gold-text">LUXESPHERE</span>
                <span className="brand-tag">LIVE IN LUXURY</span>
              </span>
            </Link>
            <p>Premium electronics, fashion and home essentials, hand-picked and delivered across India.</p>
          </div>
          <div>
            <h4>Shop</h4>
            <Link to="/shop">All products</Link>
            <Link to="/shop?onSale=true&sort=discount">Deals & offers</Link>
            <Link to="/shop?sort=newest">New arrivals</Link>
            <Link to="/shop?featured=true">Featured</Link>
            <Link to="/shop?sort=popular">Best sellers</Link>
          </div>
          <div>
            <h4>Account</h4>
            <Link to="/account/orders">My orders</Link>
            <Link to="/account/profile">Profile & addresses</Link>
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/cart">Cart</Link>
          </div>
          <div>
            <h4>Help</h4>
            <a href="mailto:support@luxesphere.com">support@luxesphere.com</a>
            <p>Mon–Sat, 9am–7pm IST</p>
            <p>7-day easy returns</p>
          </div>
          <div>
            <h4>We accept</h4>
            <div className="lx-pay"><span>CASH</span><span>UPI</span><span>COD</span></div>
            <p className="mt-2">Secure checkout · prices include GST</p>
          </div>
        </div>
        <div className="bottom">© {new Date().getFullYear()} LuxeSphere. All rights reserved.</div>
      </div>
    </footer>
  );
}

export const PERKS = [
  { icon: MdLocalShipping, title: 'Free delivery', text: 'On orders over ₹999' },
  { icon: MdAssignmentReturn, title: 'Easy returns', text: '7-day return window' },
  { icon: MdVerifiedUser, title: 'Secure checkout', text: 'Your data is protected' },
  { icon: MdSupportAgent, title: 'Real support', text: 'Mon–Sat, 9am–7pm' }
];

export const HERO_PERKS = [
  { icon: MdWorkspacePremium, label: ['Premium', 'quality'] },
  { icon: MdLocalShipping, label: ['Fast & free', 'delivery'] },
  { icon: MdAssignmentReturn, label: ['7-day easy', 'returns'] },
  { icon: MdVerifiedUser, label: ['Secure', 'checkout'] }
];

export default function StoreLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <StoreHeader />
      <main id="main">
        <Outlet />
      </main>
      <StoreFooter />
    </>
  );
}
