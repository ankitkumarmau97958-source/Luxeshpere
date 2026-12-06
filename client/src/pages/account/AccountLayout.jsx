import { NavLink, Outlet } from 'react-router-dom';
import { FiPackage, FiUser, FiHeart } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';

export default function AccountLayout() {
  const { user } = useAuth();
  return (
    <div className="container">
      <div className="account-layout">
        <nav className="card account-nav" aria-label="My account">
          <p className="muted" style={{ padding: '8px 12px', margin: 0, fontSize: 13 }}>Hello, <strong style={{ color: 'var(--text)' }}>{user?.name}</strong></p>
          <NavLink to="/account/orders"><FiPackage aria-hidden="true" /> My orders</NavLink>
          <NavLink to="/account/profile"><FiUser aria-hidden="true" /> Profile & addresses</NavLink>
          <NavLink to="/wishlist"><FiHeart aria-hidden="true" /> Wishlist</NavLink>
        </nav>
        <div><Outlet /></div>
      </div>
    </div>
  );
}
