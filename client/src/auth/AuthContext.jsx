import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest, ApiError } from '../api/client.js';

// "Context" shares one value (who is signed in) with every component, without passing props down by hand.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true); // true while we ask the server "am I signed in?"

  // On first load, ask the server who we are. The browser can't read the httpOnly cookie itself.
  useEffect(() => {
    let cancelled = false;
    apiRequest('/auth/me')
      .then((data) => !cancelled && setUser(data.user))
      .catch(() => !cancelled && setUser(null))
      .finally(() => !cancelled && setChecking(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await apiRequest('/auth/login', { method: 'POST', body: { email, password } });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
    } finally {
      setUser(null); // forget the user locally even if the server call failed
    }
  }, []);

  // Choose a new password (forced after first sign-in / an admin reset, or any time from the top bar).
  const changePassword = useCallback(async (currentPassword, newPassword) => {
    const data = await apiRequest('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
    setUser(data.user);
    return data.user;
  }, []);

  const value = useMemo(() => ({ user, checking, login, logout, changePassword }), [user, checking, login, logout, changePassword]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function homePathFor(user) {
  if (user?.mustChangePassword) return '/change-password';
  if (user?.role === 'admin') return '/admin/students';
  return user?.role === 'teacher' ? '/teacher/dashboard' : '/student/dashboard';
}
