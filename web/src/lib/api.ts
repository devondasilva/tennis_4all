// Client HTTP de l'API Tennis 4 All
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';
const TOKEN_KEY = 't4a_token';

export const tokenStore = {
  get: () => {
    try { return localStorage.getItem(TOKEN_KEY); } catch { return null; }
  },
  set: (t: string | null) => {
    try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch { /* stockage indisponible */ }
  },
};

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`${BASE}/api${path}`, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    headers: {
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) tokenStore.set(null);
    throw new ApiError(res.status, (data as { error?: string }).error ?? 'Something went wrong');
  }
  return data as T;
}

/* ---------- Types ---------- */
export type Level = 'ALL' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export interface User { id: string; email: string; firstName: string; lastName: string; phone: string | null; role: 'CLIENT' | 'COACH' | 'ADMIN'; level: Level; }
export interface Program {
  id: string; slug: string; title: string; tagline: string; description: string; durationMin: number; durationLabel: string;
  intensity: string; priceCents: number; badge: string | null; features: string[]; level: Level; capacity: number; color: string;
}
export interface Package { id: string; name: string; description: string | null; sessions: number; priceCents: number; validityDays: number; programId: string; program: Pick<Program, 'id' | 'title' | 'slug' | 'priceCents' | 'color'>; }
export interface Slot {
  id: string; startsAt: string; endsAt: string; capacity: number; spotsLeft: number; coach: string | null; notes: string | null;
  program: Pick<Program, 'id' | 'title' | 'slug' | 'priceCents' | 'color'>; location: { id: string; name: string; city: string | null } | null;
}
export interface Credit { id: string; total: number; remaining: number; expiresAt: string | null; reason: string | null; program: { id: string; title: string; slug: string }; package: { name: string } | null; }
export interface Order { id: string; kind: 'BOOKING' | 'PACKAGE'; status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED'; provider: string; amountCents: number; currency: string; description: string; createdAt: string; paidAt: string | null; }
export interface Booking {
  id: string; status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'; createdAt: string; creditId: string | null;
  slot: { id: string; startsAt: string; endsAt: string; program: { title: string; slug: string; color: string }; location: { name: string; city: string | null } | null; coach: { firstName: string; lastName: string } | null };
  order: { id: string; amountCents: number; provider: string; status: string } | null;
}
export interface SiteConfig { currency: string; cancelHours: number; payments: { stripe: boolean; stripeMethods: string[]; paypal: boolean; demo: boolean } }
export type Settings = Record<string, string>;

/* ---------- Format ---------- */
export const money = (cents: number, currency = 'usd') =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
export const fmtShort = (iso: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const levelLabel: Record<Level, string> = { ALL: 'All Levels', BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' };
