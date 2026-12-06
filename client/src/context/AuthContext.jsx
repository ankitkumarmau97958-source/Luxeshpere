import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../utils/api';

export const AuthContext = createContext({ user: null, ready: false });

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(() => {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  });
  const [ready, setReady] = useState(false);

  const setUser = useCallback((u) => {
    setUserState(u);
    if (u) localStorage.setItem('user', JSON.stringify(u));
    else localStorage.removeItem('user');
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    setUser(null);
  }, [setUser]);

  // Refresh the profile from the server on load (validates the stored token).
  useEffect(() => {
    if (!localStorage.getItem('token')) {
      setUser(null);
      setReady(true);
      return;
    }
    api.get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => logout())
      .finally(() => setReady(true));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [setUser]);

  const finish = (data) => {
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data.user;
  };
  const login = async (email, password) => finish((await api.post('/auth/login', { email, password })).data);
  const register = async (name, email, password) => finish((await api.post('/auth/register', { name, email, password })).data);
  const googleLogin = async (credential) => finish((await api.post('/auth/google', { credential })).data);
  const resetPassword = async (token, password) => finish((await api.post(`/auth/reset-password/${token}`, { password })).data);

  return (
    <AuthContext.Provider value={{ user, ready, setUser, login, register, googleLogin, resetPassword, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
