import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { TbMenuDeep, TbLayoutDashboardFilled } from 'react-icons/tb';
import { MdShoppingCart, MdCategory, MdLocalOffer, MdStorefront, MdAddBox, MdQuestionAnswer } from 'react-icons/md';
import { FaCircleUser, FaBoxOpen } from 'react-icons/fa6';
import { HiOutlineLogout } from 'react-icons/hi';
import { IoMoon, IoSunny } from 'react-icons/io5';
import { FiSearch } from 'react-icons/fi';
import logo from '../assets/logo.webp';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const LINKS = [
  { to: '/admin', label: 'Dashboard', icon: TbLayoutDashboardFilled, end: true },
  { to: '/admin/orders', label: 'Orders', icon: MdShoppingCart },
  { to: '/admin/products', label: 'Products', icon: FaBoxOpen, end: true },
  { to: '/admin/products/new', label: 'Add product', icon: MdAddBox },
  { to: '/admin/categories', label: 'Categories', icon: MdCategory },
  { to: '/admin/coupons', label: 'Coupons', icon: MdLocalOffer },
  { to: '/admin/questions', label: 'Questions', icon: MdQuestionAnswer },
  { to: '/admin/users', label: 'Users', icon: FaCircleUser }
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false); // desktop
  const [mobileOpen, setMobileOpen] = useState(false); // mobile
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const toggle = () => (window.innerWidth <= 992 ? setMobileOpen(!mobileOpen) : setCollapsed(!collapsed));
  const search = (e) => {
    e.preventDefault();
    if (q.trim()) navigate(`/admin/products?search=${encodeURIComponent(q.trim())}`);
  };

  return (
    <>
      <a href="#admin-main" className="skip-link">Skip to content</a>
      <header className="admin-header">
        <div className="part">
          <Link to="/admin" className="brand"><img src={logo} alt="" /><span>LuxeSphere</span></Link>
          <button type="button" className="icon-btn" onClick={toggle} aria-label="Toggle sidebar" aria-expanded={!collapsed || mobileOpen}>
            <TbMenuDeep />
          </button>
          <form className="admin-search" role="search" onSubmit={search}>
            <FiSearch aria-hidden="true" />
            <label htmlFor="admin-q" className="sr-only">Search products</label>
            <input id="admin-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" />
          </form>
        </div>
        <div className="part">
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}>
            {theme === 'light' ? <IoMoon /> : <IoSunny />}
          </button>
          <Link to="/" className="btn btn-outline btn-sm"><MdStorefront aria-hidden="true" /> View store</Link>
          <span className="muted" style={{ fontSize: 14, fontWeight: 600 }}>{user?.name}</span>
        </div>
      </header>

      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'open' : ''}`} aria-label="Admin navigation">
        <ul>
          <li className="section-label">Manage</li>
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end}><Icon aria-hidden="true" /> {label}</NavLink>
            </li>
          ))}
        </ul>
        <div className="bottom">
          <button type="button" className="btn btn-primary btn-block" onClick={() => { logout(); navigate('/login'); }}>
            <HiOutlineLogout aria-hidden="true" /> Logout
          </button>
        </div>
      </aside>
      <div className={`admin-backdrop ${mobileOpen ? 'show' : ''}`} onClick={() => setMobileOpen(false)} aria-hidden="true" />

      <main id="admin-main" className={`admin-content ${collapsed ? 'full' : ''}`}>
        <Outlet />
      </main>
    </>
  );
}
