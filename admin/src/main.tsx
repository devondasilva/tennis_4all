import { StrictMode, useEffect, useState, type FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CalendarDays, CreditCard, ExternalLink, Layers, LayoutDashboard, ListChecks, LogOut, Mail, Menu, Settings as SettingsIcon, Users, X } from 'lucide-react';
import './index.css';
import { api, setUnauthorizedHandler, token } from './api';
import { ErrorBox, Spinner } from './components/ui';
import Overview from './pages/Overview';
import Planning from './pages/Planning';
import Bookings from './pages/Bookings';
import Clients from './pages/Clients';
import Payments from './pages/Payments';
import Catalog from './pages/Catalog';
import Messages from './pages/Messages';
import Settings from './pages/Settings';

export interface Me { id: string; firstName: string; lastName: string; email: string; role: 'ADMIN' | 'COACH' | 'CLIENT' }
const SITE_URL = (import.meta.env.VITE_SITE_URL as string | undefined) ?? '/';

function Login({ onLogin }: { onLogin: (u: Me) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true); setErr(null);
    try {
      const r = await api<{ token: string; user: Me }>('/auth/login', { body: f });
      if (r.user.role === 'CLIENT') throw new Error("Ce compte n'a pas accès au dashboard");
      token.set(r.token);
      onLogin(r.user);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen bg-navy flex items-center justify-center p-4">
      <form onSubmit={submit} className="bg-white rounded-[2rem] p-8 sm:p-10 w-full max-w-sm space-y-4">
        <Brand />
        <h1 className="text-3xl font-black tracking-tighter pt-4">Dashboard <span className="text-orange">Coach</span></h1>
        <input name="email" type="email" required placeholder="E-mail" className="input" autoComplete="email" />
        <input name="password" type="password" required placeholder="Mot de passe" className="input" autoComplete="current-password" />
        <ErrorBox>{err}</ErrorBox>
        <button disabled={busy} className="btn-navy w-full">{busy ? <Spinner /> : 'Se connecter'}</button>
      </form>
    </div>
  );
}

const Brand = ({ light = false }: { light?: boolean }) => (
  <div className="flex items-center gap-2.5">
    <svg viewBox="0 0 64 64" className="w-8 h-8"><circle cx="32" cy="32" r="30" fill="#f7921e" /><path d="M10 14c12 8 12 28 0 36M54 14c-12 8-12 28 0 36" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></svg>
    <span className={`font-black tracking-tighter text-lg ${light ? 'text-white' : 'text-navy'}`}>TENNIS<span className="text-orange">4</span>ALL</span>
  </div>
);

const nav = [
  { to: '/', label: "Vue d'ensemble", icon: LayoutDashboard, end: true },
  { to: '/planning', label: 'Planning', icon: CalendarDays },
  { to: '/bookings', label: 'Réservations', icon: ListChecks },
  { to: '/clients', label: 'Clients & équipe', icon: Users },
  { to: '/payments', label: 'Paiements', icon: CreditCard, admin: true },
  { to: '/catalog', label: 'Programmes & packs', icon: Layers },
  { to: '/messages', label: 'Messages', icon: Mail },
  { to: '/settings', label: 'Réglages du site', icon: SettingsIcon, admin: true },
];

function Shell({ me, onLogout }: { me: Me; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  const isAdmin = me.role === 'ADMIN';

  return (
    <div className="min-h-screen bg-court text-navy lg:flex">
      <aside className={`fixed lg:sticky top-0 z-40 h-screen w-64 bg-navy text-white flex flex-col p-5 transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex justify-between items-center"><Brand light /><button className="lg:hidden" onClick={() => setOpen(false)}><X /></button></div>
        <nav className="mt-10 space-y-1 flex-1">
          {nav.filter((n) => !n.admin || isAdmin).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-colors ${isActive ? 'bg-orange text-white' : 'text-white/70 hover:bg-white/10'}`}>
              <n.icon size={18} /> {n.label}
            </NavLink>
          ))}
        </nav>
        <a href={SITE_URL} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-xs font-bold text-white/60 hover:text-orange px-3 py-2"><ExternalLink size={14} /> Voir le site</a>
        <div className="border-t border-white/10 pt-4 mt-2 flex items-center justify-between">
          <div className="min-w-0"><p className="font-black truncate">{me.firstName} {me.lastName}</p><p className="text-[10px] font-black uppercase tracking-widest text-orange">{me.role}</p></div>
          <button onClick={onLogout} className="p-2 rounded-lg hover:bg-white/10" aria-label="Déconnexion"><LogOut size={18} /></button>
        </div>
      </aside>
      {open && <div className="fixed inset-0 bg-navy/50 z-30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex-1 min-w-0">
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-gray-100 px-4 py-3 flex items-center justify-between">
          <Brand /><button onClick={() => setOpen(true)} className="p-2 bg-navy text-white rounded-lg"><Menu size={20} /></button>
        </header>
        <main className="p-4 sm:p-8 max-w-[1400px]">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/planning" element={<Planning isAdmin={isAdmin} />} />
            <Route path="/bookings" element={<Bookings />} />
            <Route path="/clients" element={<Clients isAdmin={isAdmin} me={me} />} />
            {isAdmin && <Route path="/payments" element={<Payments />} />}
            <Route path="/catalog" element={<Catalog isAdmin={isAdmin} />} />
            <Route path="/messages" element={<Messages />} />
            {isAdmin && <Route path="/settings" element={<Settings />} />}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setUnauthorizedHandler(() => setMe(null));
    if (!token.get()) { setReady(true); return; }
    api<Me>('/auth/me').then((u) => setMe(u.role === 'CLIENT' ? null : u)).catch(() => {}).finally(() => setReady(true));
  }, []);
  if (!ready) return <div className="min-h-screen flex items-center justify-center"><Spinner /></div>;
  if (!me) return <Login onLogin={setMe} />;
  return <Shell me={me} onLogout={() => { token.set(null); setMe(null); }} />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
