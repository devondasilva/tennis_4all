import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, tokenStore, type Settings, type SiteConfig, type User } from './api';

interface Ctx {
  user: User | null;
  ready: boolean;
  settings: Settings;
  config: SiteConfig | null;
  login: (email: string, password: string) => Promise<User>;
  register: (data: Record<string, string>) => Promise<User>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  authOpen: boolean;
  openAuth: (onDone?: () => void) => void;
  closeAuth: (success?: boolean) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>({});
  const [config, setConfig] = useState<SiteConfig | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [after, setAfter] = useState<(() => void) | null>(null);

  const refreshUser = useCallback(async () => {
    if (!tokenStore.get()) return setUser(null);
    try { setUser(await api<User>('/auth/me')); } catch { setUser(null); }
  }, []);

  useEffect(() => {
    Promise.all([
      refreshUser(),
      api<Settings>('/settings').then(setSettings).catch(() => {}),
      api<SiteConfig>('/config').then(setConfig).catch(() => {}),
    ]).finally(() => setReady(true));
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { body: { email, password } });
    tokenStore.set(r.token);
    setUser(r.user);
    return r.user;
  };
  const register = async (data: Record<string, string>) => {
    const r = await api<{ token: string; user: User }>('/auth/register', { body: data });
    tokenStore.set(r.token);
    setUser(r.user);
    return r.user;
  };
  const logout = () => { tokenStore.set(null); setUser(null); };

  const openAuth = (onDone?: () => void) => { setAfter(() => onDone ?? null); setAuthOpen(true); };
  const closeAuth = (success = false) => {
    setAuthOpen(false);
    if (success && after) after();
    setAfter(null);
  };

  return (
    <AppCtx.Provider value={{ user, ready, settings, config, login, register, logout, refreshUser, authOpen, openAuth, closeAuth }}>
      {children}
    </AppCtx.Provider>
  );
}

export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp hors AppProvider');
  return c;
};

/** Petit hook de chargement de données. */
export function useFetch<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!path);
  const load = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try { setData(await api<T>(path)); setError(null); } catch (e) { setError((e as Error).message); } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, error, loading, reload: load, setData };
}
