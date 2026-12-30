import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setCsrf } from './api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [meta, setMeta] = useState(null);
  const [booting, setBooting] = useState(true);

  const loadMeta = useCallback(async () => {
    const m = await api.get('/meta');
    setMeta(m); return m;
  }, []);

  const reset = useCallback(() => { setUser(null); setMeta(null); setCsrf(''); }, []);

  useEffect(() => {
    (async () => {
      try {
        const me = await api.get('/auth/me', { allow401: true });
        if (me.user) { setCsrf(me.csrfToken); setUser(me.user); await loadMeta(); } else reset();
      } catch { reset(); }
      finally { setBooting(false); }
    })();
    const onUnauth = () => reset();
    window.addEventListener('tayco:unauthorized', onUnauth);
    return () => window.removeEventListener('tayco:unauthorized', onUnauth);
  }, [loadMeta, reset]);

  const acceptSession = useCallback(async (res) => {
    setCsrf(res.csrfToken); setUser(res.user);
    await loadMeta();
    return res.user;
  }, [loadMeta]);

  const login = useCallback(async (email, password, totp) => {
    const res = await api.post('/auth/login', { email, password, ...(totp ? { totp } : {}) }, { allow401: true });
    if (res.twoFactorRequired) return res;
    return acceptSession(res);
  }, [acceptSession]);

  const demoLogin = useCallback(async (role) => {
    const res = await api.post('/auth/demo-login', { role }, { allow401: true });
    return acceptSession(res);
  }, [acceptSession]);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* ignore */ }
    reset();
  }, [reset]);

  return (
    <AuthCtx.Provider value={{ user, setUser, meta, setMeta, loadMeta, refreshMeta: loadMeta, booting, login, demoLogin, logout, perms: meta?.perms || {} }}>
      {children}
    </AuthCtx.Provider>
  );
}
export const useAuth = () => useContext(AuthCtx);
