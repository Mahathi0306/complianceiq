import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { api, getSession, saveSession } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getSession()?.user || null);

  const establish = useCallback((payload) => {
    saveSession(payload);
    setUser(payload.user);
    return payload.user;
  }, []);

  const login = useCallback(async (email, password) => establish(await api.post('/auth/login', { email, password })), [establish]);

  const logout = useCallback(() => {
    saveSession(null);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export const canInvestigate = (user) => ['ANALYST', 'ADMIN'].includes(user?.role);
export const isOfficer = (user) => ['REVIEWER', 'ADMIN'].includes(user?.role);
