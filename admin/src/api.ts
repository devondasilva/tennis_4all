// Client HTTP de l'API (dashboard)
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const KEY = 't4a_admin_token';

export const token = {
  get: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
  set: (t: string | null) => { try { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } catch { /* */ } },
};

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (fn: () => void) => { onUnauthorized = fn; };

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const t = token.get();
  const res = await fetch(`${BASE}/api${path}`, {
    method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
    headers: { ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(t ? { Authorization: `Bearer ${t}` } : {}) },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { token.set(null); onUnauthorized(); }
  if (!res.ok) {
    const details = (data as any).details ? ' — ' + Object.entries((data as any).details).map(([k, v]) => `${k}: ${(v as string[]).join(', ')}`).join(' · ') : '';
    throw new Error(((data as any).error ?? 'Error') + details);
  }
  return data as T;
}

export const money = (cents: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format((cents ?? 0) / 100);
export const dShort = (iso: string | Date) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
export const dLong = (iso: string | Date) => new Date(iso).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
export const time = (iso: string | Date) => new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
export const dateTime = (iso: string | Date) => `${dShort(iso)} · ${time(iso)}`;

export const STATUS_FR: Record<string, string> = {
  PENDING: 'Pending', CONFIRMED: 'Confirmed', COMPLETED: 'Attended', CANCELLED: 'Cancelled', NO_SHOW: 'No-show',
  PAID: 'Paid', FAILED: 'Failed', REFUNDED: 'Refunded',
};
export const PROVIDER_FR: Record<string, string> = { STRIPE: 'Card / Cash App', PAYPAL: 'PayPal', CASH: 'At the club', CREDIT: 'Package', DEMO: 'Demo' };
export const LEVEL_FR: Record<string, string> = { ALL: 'All levels', BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' };
export const ROLE_FR: Record<string, string> = { CLIENT: 'Client', COACH: 'Coach', ADMIN: 'Admin' };
