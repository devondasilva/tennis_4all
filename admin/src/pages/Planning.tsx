import { useMemo, useState, type FormEvent } from 'react';
import { CalendarPlus, Check, ChevronLeft, ChevronRight, Trash2, UserPlus, UserX, XCircle } from 'lucide-react';
import { api, dLong, money, PROVIDER_FR, time } from '../api';
import { ErrorBox, Field, Modal, PageTitle, Spinner, Status, useAction, useData } from '../components/ui';

interface Program { id: string; title: string; capacity: number; durationMin: number; color: string; active: boolean }
interface Opt { id: string; name?: string; firstName?: string; lastName?: string }
interface SlotRow {
  id: string; startsAt: string; endsAt: string; capacity: number; cancelled: boolean; notes: string | null;
  program: { title: string; color: string; priceCents: number }; location: { name: string } | null; coach: { firstName: string; lastName: string } | null;
  bookings: { id: string; status: string; user: { id: string; firstName: string; lastName: string; email: string; phone: string | null }; order: { provider: string; status: string } | null; creditId: string | null }[];
}

const DAY = 86_400_000;
const monday = (d: Date) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export default function Planning({ isAdmin }: { isAdmin: boolean }) {
  const [week, setWeek] = useState(() => monday(new Date()));
  const from = week.toISOString();
  const to = new Date(week.getTime() + 7 * DAY + 3_600_000).toISOString();
  const slots = useData<SlotRow[]>(`/admin/slots?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, [from]);
  const programs = useData<Program[]>('/admin/programs');
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = slots.data?.find((s) => s.id === openId) ?? null;

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => new Date(week.getFullYear(), week.getMonth(), week.getDate() + i)), [week]);

  return (
    <>
      <PageTitle title="Planning" sub="Créneaux, inscrits et présences">
        <div className="flex items-center bg-white border border-gray-200 rounded-xl">
          <button onClick={() => setWeek(new Date(week.getFullYear(), week.getMonth(), week.getDate() - 7))} className="p-2.5 hover:text-orange" aria-label="Semaine précédente"><ChevronLeft size={18} /></button>
          <button onClick={() => setWeek(monday(new Date()))} className="text-xs font-black px-2">{week.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – {new Date(week.getTime() + 6 * DAY).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</button>
          <button onClick={() => setWeek(new Date(week.getFullYear(), week.getMonth(), week.getDate() + 7))} className="p-2.5 hover:text-orange" aria-label="Semaine suivante"><ChevronRight size={18} /></button>
        </div>
        {isAdmin && <button onClick={() => setCreating(true)} className="btn-orange !py-2.5"><CalendarPlus size={14} /> Créer des créneaux</button>}
      </PageTitle>

      {slots.loading && !slots.data ? <Spinner /> : (
        <div className="grid md:grid-cols-2 xl:grid-cols-7 gap-3">
          {days.map((d) => {
            const list = (slots.data ?? []).filter((s) => new Date(s.startsAt).toDateString() === d.toDateString());
            const isToday = d.toDateString() === new Date().toDateString();
            return (
              <div key={d.toISOString()} className={`rounded-2xl p-3 min-h-[8rem] ${isToday ? 'bg-orange/10 ring-2 ring-orange/30' : 'bg-white/60 border border-gray-100'}`}>
                <p className="text-[10px] font-black uppercase tracking-widest text-navy/50">{d.toLocaleDateString('fr-FR', { weekday: 'short' })}</p>
                <p className="text-2xl font-black tracking-tighter mb-2">{d.getDate()}</p>
                <div className="space-y-2">
                  {list.map((s) => {
                    const n = s.bookings.filter((b) => b.status !== 'PENDING').length;
                    return (
                      <button key={s.id} onClick={() => setOpenId(s.id)} className={`w-full text-left bg-white rounded-xl p-2.5 border-l-4 shadow-sm hover:shadow-md transition-shadow ${s.cancelled ? 'opacity-40 line-through' : ''}`} style={{ borderLeftColor: s.program.color }}>
                        <p className="text-xs font-black">{time(s.startsAt)}</p>
                        <p className="text-xs font-bold text-navy/70 truncate">{s.program.title}</p>
                        <p className={`text-[10px] font-black mt-1 ${n >= s.capacity ? 'text-emerald-600' : 'text-navy/40'}`}>{n}/{s.capacity} inscrit(s)</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CreateSlots open={creating} onClose={() => setCreating(false)} programs={programs.data ?? []} onDone={() => { setCreating(false); slots.reload(); }} />
      {open && <SlotModal slot={open} isAdmin={isAdmin} onClose={() => setOpenId(null)} onChange={slots.reload} />}
    </>
  );
}

function CreateSlots({ open, onClose, programs, onDone }: { open: boolean; onClose: () => void; programs: Program[]; onDone: () => void }) {
  const locations = useData<Opt[]>(open ? '/admin/locations' : null, [open]);
  const coaches = useData<Opt[]>(open ? '/admin/coaches' : null, [open]);
  const [days, setDays] = useState<number[]>([1, 3, 5]);
  const { busy, error, run, setError } = useAction();
  const [result, setResult] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const times = f.times.split(/[,\s]+/).filter(Boolean);
    if (!times.every((t) => /^\d{1,2}:\d{2}$/.test(t))) return setError('Heures au format 07:00, 18:30');
    const [y, m, d] = f.start.split('-').map(Number);
    const starts: string[] = [];
    for (let i = 0; i < Number(f.weeks) * 7; i++) {
      const day = new Date(y, m - 1, d + i);
      if (!days.includes(day.getDay())) continue;
      for (const t of times) {
        const [h, min] = t.split(':').map(Number);
        const s = new Date(y, m - 1, d + i, h, min);
        if (s > new Date()) starts.push(s.toISOString());
      }
    }
    if (!starts.length) return setError('Aucun créneau à créer avec ces paramètres');
    const r = await run(() => api<{ created: number }>('/admin/slots', {
      body: {
        programId: f.programId, locationId: f.locationId || null, coachId: f.coachId || null, starts,
        capacity: f.capacity ? Number(f.capacity) : undefined, durationMin: f.durationMin ? Number(f.durationMin) : undefined, notes: f.notes || null,
      },
    }));
    if (r) { setResult(`${r.created} créneau(x) créé(s)`); setTimeout(() => { setResult(null); onDone(); }, 900); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Créer des créneaux" wide>
      <form onSubmit={submit} className="grid sm:grid-cols-3 gap-4">
        <Field label="Programme" className="sm:col-span-3">
          <select name="programId" required className="input">{programs.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.title} — {p.durationMin} min, {p.capacity} place(s)</option>)}</select>
        </Field>
        <Field label="Lieu"><select name="locationId" className="input"><option value="">—</option>{locations.data?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
        <Field label="Coach"><select name="coachId" className="input"><option value="">—</option>{coaches.data?.map((c) => <option key={c.id} value={c.id}>{c.firstName} {c.lastName}</option>)}</select></Field>
        <Field label="Places (optionnel)"><input name="capacity" type="number" min={1} className="input" placeholder="par défaut" /></Field>
        <Field label="À partir du"><input name="start" type="date" required className="input" defaultValue={new Date(Date.now() + DAY).toISOString().slice(0, 10)} /></Field>
        <Field label="Pendant (semaines)"><input name="weeks" type="number" min={1} max={26} defaultValue={4} className="input" /></Field>
        <Field label="Durée en min (optionnel)"><input name="durationMin" type="number" min={15} className="input" placeholder="par défaut" /></Field>
        <div className="sm:col-span-3">
          <span className="label !tracking-widest text-navy/40">Jours</span>
          <div className="flex gap-2 mt-1 flex-wrap">
            {WEEKDAYS.map((w, i) => {
              const js = (i + 1) % 7;
              const on = days.includes(js);
              return <button type="button" key={w} onClick={() => setDays(on ? days.filter((x) => x !== js) : [...days, js])} className={`w-14 py-2 rounded-xl text-sm font-black border-2 ${on ? 'bg-navy text-white border-navy' : 'border-gray-200'}`}>{w}</button>;
            })}
          </div>
        </div>
        <Field label="Heures de début (séparées par des virgules)" className="sm:col-span-3"><input name="times" required className="input" defaultValue="07:00, 09:00, 16:00, 18:00" /></Field>
        <Field label="Note (visible des joueurs)" className="sm:col-span-3"><input name="notes" className="input" placeholder="ex. Bring your own racquet" /></Field>
        <div className="sm:col-span-3 space-y-3">
          <ErrorBox>{error}</ErrorBox>
          {result && <div className="rounded-xl bg-emerald-50 text-emerald-700 font-bold px-4 py-3 text-sm">{result}</div>}
          <button disabled={busy} className="btn-orange w-full">{busy ? <Spinner /> : 'Créer'}</button>
        </div>
      </form>
    </Modal>
  );
}

function SlotModal({ slot, isAdmin, onClose, onChange }: { slot: SlotRow; isAdmin: boolean; onClose: () => void; onChange: () => void }) {
  const { busy, error, run } = useAction();
  const [q, setQ] = useState('');
  const users = useData<{ id: string; firstName: string; lastName: string; email: string; creditsLeft: number }[]>(q.length >= 2 ? `/admin/users?q=${encodeURIComponent(q)}` : null, [q]);
  const [pay, setPay] = useState('cash');
  const active = slot.bookings.filter((b) => b.status !== 'PENDING');

  const act = async (fn: () => Promise<unknown>) => { if (await run(fn) !== undefined) onChange(); };

  return (
    <Modal open onClose={onClose} title={slot.program.title} wide>
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm font-semibold text-navy/70 mb-5">
        <span className="capitalize">{dLong(slot.startsAt)}</span><span>{time(slot.startsAt)} – {time(slot.endsAt)}</span>
        {slot.location && <span>{slot.location.name}</span>}{slot.coach && <span>Coach {slot.coach.firstName}</span>}
        <span>{money(slot.program.priceCents)}</span><span className="font-black text-navy">{active.length}/{slot.capacity} inscrit(s)</span>
        {slot.cancelled && <span className="text-red-600 font-black">CRÉNEAU ANNULÉ</span>}
      </div>

      <div className="rounded-2xl border border-gray-100 overflow-x-auto">
        <table className="w-full">
          <thead><tr><th className="th">Joueur</th><th className="th">Contact</th><th className="th">Paiement</th><th className="th">Statut</th><th className="th text-right">Actions</th></tr></thead>
          <tbody>
            {active.map((b) => (
              <tr key={b.id}>
                <td className="td font-bold whitespace-nowrap">{b.user.firstName} {b.user.lastName}</td>
                <td className="td text-xs text-navy/60">{b.user.email}<br />{b.user.phone}</td>
                <td className="td text-xs whitespace-nowrap">{b.creditId ? 'Pack' : b.order ? `${PROVIDER_FR[b.order.provider]}${b.order.status !== 'PAID' ? ' (à encaisser)' : ''}` : 'Offert'}</td>
                <td className="td"><Status s={b.status} /></td>
                <td className="td">
                  {b.status !== 'CANCELLED' && (
                    <div className="flex gap-1 justify-end">
                      <button disabled={busy} onClick={() => act(() => api(`/admin/bookings/${b.id}`, { method: 'PATCH', body: { status: 'COMPLETED' } }))} className="btn-sm" title="Présent"><Check size={12} /></button>
                      <button disabled={busy} onClick={() => act(() => api(`/admin/bookings/${b.id}`, { method: 'PATCH', body: { status: 'NO_SHOW' } }))} className="btn-sm" title="Absent"><UserX size={12} /></button>
                      <button disabled={busy} onClick={() => confirm('Annuler cette réservation ? Le joueur récupère une séance.') && act(() => api(`/admin/bookings/${b.id}/cancel`, { body: { giveCredit: true } }))} className="btn-sm !text-red-600" title="Annuler"><XCircle size={12} /></button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!active.length && <tr><td colSpan={5} className="td text-center text-navy/40 py-6">Aucun inscrit</td></tr>}
          </tbody>
        </table>
      </div>

      {!slot.cancelled && (
        <div className="mt-6 rounded-2xl bg-court p-4 space-y-3">
          <p className="label text-navy/50 flex items-center gap-2"><UserPlus size={14} /> Inscrire un joueur</p>
          <div className="grid sm:grid-cols-3 gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un client (nom, e-mail)" className="input sm:col-span-2" />
            <select value={pay} onChange={(e) => setPay(e.target.value)} className="input">
              <option value="cash">Payé au club (cash)</option><option value="unpaid">À encaisser</option><option value="credit">Utiliser son pack</option><option value="free">Offert</option>
            </select>
          </div>
          {users.data?.slice(0, 6).map((u) => (
            <div key={u.id} className="flex items-center justify-between bg-white rounded-xl px-3 py-2">
              <span className="text-sm font-bold">{u.firstName} {u.lastName} <span className="text-navy/40 font-semibold">· {u.email} · {u.creditsLeft} séance(s) en pack</span></span>
              <button disabled={busy} onClick={() => act(() => api('/admin/bookings', { body: { userId: u.id, slotId: slot.id, payment: pay } })).then(() => setQ(''))} className="btn-sm">Inscrire</button>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4"><ErrorBox>{error}</ErrorBox></div>

      {isAdmin && !slot.cancelled && (
        <div className="flex flex-wrap gap-2 justify-end mt-6 pt-4 border-t border-gray-100">
          {!slot.bookings.length && (
            <button disabled={busy} onClick={() => confirm('Supprimer ce créneau ?') && run(() => api(`/admin/slots/${slot.id}`, { method: 'DELETE' })).then((r) => { if (r) { onChange(); onClose(); } })} className="btn-sm"><Trash2 size={12} /> Supprimer</button>
          )}
          <button disabled={busy} onClick={() => confirm('Annuler ce créneau (pluie, absence…) ? Chaque inscrit récupère une séance.') && act(() => api(`/admin/slots/${slot.id}/cancel`, { body: {} }))} className="btn-sm !text-red-600"><XCircle size={12} /> Annuler le créneau</button>
        </div>
      )}
    </Modal>
  );
}
