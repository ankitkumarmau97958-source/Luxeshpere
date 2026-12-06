import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../utils/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const WishlistContext = createContext({ ids: [], has: () => false, toggle: () => {} });

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [ids, setIds] = useState([]);

  useEffect(() => {
    if (!user) { setIds([]); return; }
    api.get('/wishlist').then((r) => setIds(r.data.ids)).catch(() => {});
  }, [user]);

  const has = useCallback((id) => ids.includes(String(id)), [ids]);

  const toggle = useCallback(
    async (product) => {
      if (!user) {
        notify('Please sign in to save items to your wishlist', 'info');
        navigate('/login', { state: { from: window.location.pathname } });
        return;
      }
      const on = ids.includes(String(product._id));
      try {
        const { data } = on ? await api.delete(`/wishlist/${product._id}`) : await api.post(`/wishlist/${product._id}`);
        setIds(data.ids);
        notify(on ? 'Removed from wishlist' : 'Saved to wishlist');
      } catch (err) {
        notify(errorMessage(err), 'error');
      }
    },
    [ids, user, notify, navigate]
  );

  return <WishlistContext.Provider value={{ ids, has, toggle }}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => useContext(WishlistContext);
