/**
 * Authentication context and provider for the OSP Hours Tracker.
 * Provides { user, token, loginUser, logoutUser } to the whole app.
 *
 * The `user` object is a merge of the decoded JWT payload and the staff
 * record returned by the login endpoint, giving consumers access to both
 * auth claims (sub, role, exp) and profile fields (first_name, last_name,
 * username, id). Staff details are persisted to localStorage under the key
 * `osp_staff` so they survive a page refresh without a round-trip to the API.
 *
 * @module AuthContext
 */
import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import * as api from '../api/api.js';

/** @type {React.Context} */
const AuthContext = createContext(null);

/**
 * Decode a JWT payload without verifying (client-side only).
 * @param {string} token - JWT string
 * @returns {object|null} Decoded payload or null
 */
function decodeToken(token) {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
  } catch {
    return null;
  }
}

/**
 * AuthProvider wraps the app and manages JWT state.
 * @param {{ children: React.ReactNode }} props
 */
export function AuthProvider({ children }) {
  const [token, setToken]   = useState(null);
  const [user, setUser]     = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const refreshTimer    = useRef(null);
  const scheduleRef     = useRef(() => {});

  /**
   * Call the refresh_token action and, on success, store the new token and
   * reschedule the next refresh. On failure, do nothing further — the
   * current token simply expires naturally and the next authenticated
   * action will prompt the user to log in again.
   * @param {string} tok
   */
  const refreshAndReschedule = useCallback(async (tok) => {
    try {
      const { token: newToken } = await api.refreshToken(tok);
      localStorage.setItem('osp_token', newToken);
      setToken(newToken);
      setUser(u => ({ ...u, ...decodeToken(newToken) }));
      scheduleRef.current(newToken);
    } catch {
      // Let it expire naturally.
    }
  }, []);

  /**
   * Schedule a proactive token refresh 30 minutes before the given token's
   * expiry (or in 10s if it's already within that window). Replaces any
   * previously scheduled refresh.
   * @param {string} tok
   */
  const scheduleRefresh = useCallback((tok) => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    const payload = decodeToken(tok);
    if (!payload?.exp) return;
    const msUntilExpiry  = payload.exp * 1000 - Date.now();
    const msUntilRefresh = Math.max(msUntilExpiry - 30 * 60 * 1000, 10_000);
    refreshTimer.current = setTimeout(() => refreshAndReschedule(tok), msUntilRefresh);
  }, [refreshAndReschedule]);

  // Keep the ref in sync so refreshAndReschedule can call the latest
  // scheduleRefresh without a circular useCallback dependency.
  useEffect(() => { scheduleRef.current = scheduleRefresh; }, [scheduleRefresh]);

  // Restore session from localStorage on mount
  useEffect(() => {
    const stored      = localStorage.getItem('osp_token');
    const storedStaff = localStorage.getItem('osp_staff');
    if (stored) {
      const payload = decodeToken(stored);
      if (payload && payload.exp > Date.now() / 1000) {
        const staff = storedStaff ? JSON.parse(storedStaff) : {};
        setToken(stored);
        setUser({ ...payload, ...staff });
        scheduleRefresh(stored);
      } else {
        localStorage.removeItem('osp_token');
        localStorage.removeItem('osp_staff');
      }
    }
    setLoading(false);
    return () => { if (refreshTimer.current) clearTimeout(refreshTimer.current); };
  }, [scheduleRefresh]);

  /**
   * Authenticate with the API. On success, persists the JWT to `osp_token`
   * and the staff profile to `osp_staff` in localStorage, then sets `user`
   * to the merged payload. Redirects to /change-password if the account has
   * must_change_password set, otherwise to /dashboard.
   * @param {string} username
   * @param {string} password
   * @returns {Promise<void>}
   */
  const loginUser = useCallback(async (username, password) => {
    const data = await api.login(username, password);
    const payload = decodeToken(data.token);
    localStorage.setItem('osp_token', data.token);
    localStorage.setItem('osp_staff', JSON.stringify(data.staff));
    setToken(data.token);
    setUser({ ...payload, ...data.staff });
    scheduleRefresh(data.token);
    if (data.staff.must_change_password) {
      navigate('/change-password');
    } else {
      navigate('/dashboard');
    }
  }, [navigate, scheduleRefresh]);

  /**
   * Clear the JWT and staff profile from localStorage, reset state,
   * and redirect to /login.
   * @returns {void}
   */
  const logoutUser = useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    localStorage.removeItem('osp_token');
    localStorage.removeItem('osp_staff');
    setToken(null);
    setUser(null);
    navigate('/login');
  }, [navigate]);

  if (loading) return null;

  return (
    <AuthContext.Provider value={{ user, token, loginUser, logoutUser }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Hook to access auth context.
 * @returns {{
 *   user: { sub: number, role: string, exp: number, id: number,
 *            username: string, first_name: string, last_name: string,
 *            must_change_password: number }|null,
 *   token: string|null,
 *   loginUser: Function,
 *   logoutUser: Function
 * }}
 */
export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
