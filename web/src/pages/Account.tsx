import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CalendarDays, Clock, LogOut, MapPin, Receipt, Ticket, User } from 'lucide-react';
import { api, fmtDay, fmtShort, fmtTime, money, type Booking, type Credit, type Order } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { Alert, Badge, Empty, Spinner } from '../components/ui';

type Tab = 'upcoming' | 'history' | 'packages' | 'receipts' | 'profile';
const providerLabel: Record<string, string> = { STRIPE: 'Card / Cash App', PAYPAL: 'PayPal', CASH: 'At the club', CREDIT: 'Package', DEMO: 'Demo' };

export default function Account() {
  const { user, ready, logout, config } = useApp();
  const [tab, setTab] = useState<Tab>('upcoming');
  const bookings = useFetch<Booking[]>(user ? '/account/bookings' : null, [user?.id]);
  const credits = useFetch<Credit[]>(user ? '/account/credits' : null, [user?.id]);
  const orders = useFetch<Order[]>(user ? '/account/orders' : null, [user?.id]);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  if (!ready) return <div className="flex justify-center py-32"><Spinner /></div>;
  if (!user) return <Navigate to="/" replace />;

  const now = Date.now();
  const upcoming = (bookings.data ?? []).filter((b) => b.status === 'CONFIRMED' && new Date(b.slot.startsAt).getTime() > now).reverse();
  const history = (bookings.data ?? []).filter((b) => !upcoming.includes(b));
  const activeCredits = (credits.data ?? []).filter((c) => c.remaining > 0 && (!c.expiresAt || new Date(c.expiresAt).getTime() > now));
  const sessionsLeft = activeCredits.reduce((a, c) => a + c.remaining, 0);

  const cancel = async (b: Booking) => {
    if (!confirm(`Cancel ${b.slot.program.title} on ${fmtShort(b.slot.startsAt)}? ${b.creditId ? 'Your session goes back to your package.' : 'You will receive a session credit.'}`)) return;
    try {
      await api(`/account/bookings/${b.id}/cancel`, { body: {} });
      setMsg({ kind: 'success', text: 'Booking cancelled — your session credit is in "My packages".' });
      bookings.reload(); credits.reload();
    } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); }
  };

  const tabs: { id: Tab; label: string; icon: typeof User; n?: number }[] = [
    { id: 'upcoming', label: 'Upcoming', icon: CalendarDays, n: upcoming.length },
    { id: 'history', label: 'History', icon: Clock },
    { id: 'packages', label: 'My packages', icon: Ticket, n: sessionsLeft },
    { id: 'receipts', label: 'Receipts', icon: Receipt },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const BookingRow = ({ b, canCancel }: { b: Booking; canCancel?: boolean }) => {
    const hoursLeft = (new Date(b.slot.startsAt).getTime() - now) / 3_600_000;
    return (
      <div className="card p-5 sm:p-6 flex flex-col sm:flex-row gap-4 sm:items-center">
        <div className="w-16 shrink-0 text-center rounded-2xl py-2 text-white" style={{ backgroundColor: b.slot.program.color }}>
          <p className="label !tracking-widest opacity-80">{new Date(b.slot.startsAt).toLocaleDateString('en-US', { month: 'short' })}</p>
          <p className="text-2xl font-black tracking-tighter">{new Date(b.slot.startsAt).getDate()}</p>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap"><p className="text-lg font-black tracking-tight">{b.slot.program.title}</p><Badge status={b.status} /></div>
          <p className="text-sm font-semibold text-navy/60 mt-1">{fmtDay(b.slot.startsAt)} · {fmtTime(b.slot.startsAt)} – {fmtTime(b.slot.endsAt)}</p>
          {b.slot.location && <p className="text-xs font-semibold text-navy/50 flex items-center gap-1 mt-1"><MapPin size={12} className="text-orange" />{b.slot.location.name}</p>}
        </div>
        {canCancel && (
          hoursLeft >= (config?.cancelHours ?? 24)
            ? <button onClick={() => cancel(b)} className="btn-ghost !py-2.5 !text-[10px]">Cancel</button>
            : <p className="text-[11px] font-semibold text-navy/40 max-w-[10rem]">Less than {config?.cancelHours ?? 24} h left — contact us to change.</p>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10">
      <div className="flex flex-wrap justify-between items-end gap-6 mb-10">
        <div>
          <p className="label text-orange mb-3">Player Dashboard</p>
          <h1 className="text-5xl sm:text-6xl font-black tracking-tighter">Hi, {user.firstName}.</h1>
        </div>
        <div className="flex gap-3">
          <Link to="/book" className="btn-orange">Book a session</Link>
          <button onClick={logout} className="btn-ghost"><LogOut size={14} /> Sign out</button>
        </div>
      </div>

      <div className="grid sm:grid-cols-3 gap-4 mb-10">
        <div className="card p-6"><p className="label text-navy/40">Next session</p><p className="text-xl font-black tracking-tight mt-2">{upcoming[0] ? `${fmtShort(upcoming[0].slot.startsAt)} · ${fmtTime(upcoming[0].slot.startsAt)}` : '—'}</p></div>
        <div className="card p-6"><p className="label text-navy/40">Sessions left in packages</p><p className="text-4xl font-black tracking-tighter mt-1 text-orange">{sessionsLeft}</p></div>
        <div className="card p-6"><p className="label text-navy/40">Sessions played</p><p className="text-4xl font-black tracking-tighter mt-1">{(bookings.data ?? []).filter((b) => b.status === 'COMPLETED').length}</p></div>
      </div>

      <div className="flex gap-2 overflow-x-auto mb-6 pb-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => { setTab(t.id); setMsg(null); }} className={`shrink-0 flex items-center gap-2 label !tracking-widest px-4 py-3 rounded-full border transition-all ${tab === t.id ? 'bg-navy text-white border-navy' : 'border-gray-200 bg-white hover:border-navy'}`}>
            <t.icon size={14} /> {t.label} {!!t.n && <span className="bg-orange text-white rounded-full px-1.5">{t.n}</span>}
          </button>
        ))}
      </div>

      {msg && <div className="mb-4"><Alert kind={msg.kind}>{msg.text}</Alert></div>}

      <div className="space-y-3">
        {tab === 'upcoming' && (bookings.loading ? <Spinner /> : upcoming.length ? upcoming.map((b) => <BookingRow key={b.id} b={b} canCancel />) : <Empty title="No upcoming sessions"><Link to="/book" className="text-orange font-bold">Book your next session →</Link></Empty>)}
        {tab === 'history' && (history.length ? history.map((b) => <BookingRow key={b.id} b={b} />) : <Empty title="No history yet" />)}
        {tab === 'packages' && (
          (credits.data ?? []).length ? (
            <div className="grid sm:grid-cols-2 gap-3">
              {credits.data!.map((c) => {
                const expired = !!c.expiresAt && new Date(c.expiresAt).getTime() < now;
                return (
                  <div key={c.id} className={`card p-6 ${expired || !c.remaining ? 'opacity-50' : ''}`}>
                    <p className="label text-orange">{c.package?.name ?? c.reason ?? 'Credit'}</p>
                    <p className="text-xl font-black tracking-tight mt-1">{c.program.title}</p>
                    <div className="mt-4 h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-orange rounded-full" style={{ width: `${(c.remaining / c.total) * 100}%` }} /></div>
                    <div className="flex justify-between mt-2 text-xs font-bold text-navy/60">
                      <span>{c.remaining} / {c.total} left</span>
                      <span>{c.expiresAt ? `${expired ? 'Expired' : 'Expires'} ${fmtShort(c.expiresAt)}` : 'No expiry'}</span>
                    </div>
                    {!expired && c.remaining > 0 && <Link to={`/book?program=${c.program.slug}`} className="btn-navy w-full mt-5 !py-3 !text-[10px]">Book with this package</Link>}
                  </div>
                );
              })}
            </div>
          ) : <Empty title="No packages yet"><Link to="/packages" className="text-orange font-bold">See session packages →</Link></Empty>
        )}
        {tab === 'receipts' && (
          (orders.data ?? []).length ? (
            <div className="card divide-y divide-gray-100">
              {orders.data!.map((o) => (
                <div key={o.id} className="p-5 flex flex-wrap gap-3 justify-between items-center">
                  <div>
                    <p className="font-black tracking-tight">{o.description}</p>
                    <p className="text-xs font-semibold text-navy/50">{fmtShort(o.paidAt ?? o.createdAt)} · {providerLabel[o.provider] ?? o.provider} · #{o.id.slice(0, 8).toUpperCase()}</p>
                  </div>
                  <div className="flex items-center gap-3"><Badge status={o.status} /><p className="text-xl font-black tracking-tighter">{money(o.amountCents, o.currency)}</p></div>
                </div>
              ))}
            </div>
          ) : <Empty title="No payments yet" />
        )}
        {tab === 'profile' && <Profile />}
      </div>
    </div>
  );
}

function Profile() {
  const { user, refreshUser } = useApp();
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    try {
      await api('/auth/me', { method: 'PATCH', body: { firstName: f.firstName, lastName: f.lastName, phone: f.phone || null, level: f.level } });
      if (f.next) await api('/auth/me/password', { body: { current: f.current, next: f.next } });
      await refreshUser();
      setMsg({ kind: 'success', text: 'Profile saved.' });
    } catch (x) { setMsg({ kind: 'error', text: (x as Error).message }); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={save} className="card p-6 sm:p-8 grid sm:grid-cols-2 gap-4 max-w-3xl">
      <label className="space-y-1"><span className="label text-navy/40">First name</span><input name="firstName" defaultValue={user!.firstName} className="input" required /></label>
      <label className="space-y-1"><span className="label text-navy/40">Last name</span><input name="lastName" defaultValue={user!.lastName} className="input" required /></label>
      <label className="space-y-1"><span className="label text-navy/40">Email</span><input value={user!.email} disabled className="input opacity-60" /></label>
      <label className="space-y-1"><span className="label text-navy/40">Phone</span><input name="phone" defaultValue={user!.phone ?? ''} className="input" /></label>
      <label className="space-y-1 sm:col-span-2"><span className="label text-navy/40">Level</span>
        <select name="level" defaultValue={user!.level === 'ALL' ? 'BEGINNER' : user!.level} className="input">
          <option value="BEGINNER">Beginner / Recreational</option><option value="INTERMEDIATE">Intermediate / Club Player</option><option value="ADVANCED">Advanced / Tournament Competitor</option>
        </select>
      </label>
      <p className="label text-orange sm:col-span-2 mt-4">Change password (optional)</p>
      <input name="current" type="password" placeholder="Current password" className="input" autoComplete="current-password" />
      <input name="next" type="password" placeholder="New password (8+ characters)" minLength={8} className="input" autoComplete="new-password" />
      {msg && <div className="sm:col-span-2"><Alert kind={msg.kind}>{msg.text}</Alert></div>}
      <button disabled={busy} className="btn-navy sm:col-span-2">{busy ? <Spinner /> : 'Save changes'}</button>
    </form>
  );
}
