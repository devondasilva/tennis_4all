import { useState, type FormEvent } from 'react';
import { Download, Gift, UserPlus } from 'lucide-react';
import type { Me } from '../main';
import { api, dateTime, dShort, LEVEL_FR, money, PROVIDER_FR, ROLE_FR } from '../api';
import { ErrorBox, Field, Modal, PageTitle, Spinner, Status, Toggle, useAction, useData } from '../components/ui';
import { download, toCsv } from './Bookings';

interface UserRow { id: string; email: string; firstName: string; lastName: string; phone: string | null; role: string; level: string; active: boolean; createdAt: string; notes: string | null; sessions: number; spentCents: number; creditsLeft: number }
interface Detail extends UserRow {
  bookings: { id: string; status: string; slot: { startsAt: string; program: { title: string }; location: { name: string } | null } }[];
  orders: { id: string; description: string; status: string; provider: string; amountCents: number; createdAt: string }[];
  credits: { id: string; total: number; remaining: number; expiresAt: string | null; reason: string | null; program: { title: string } }[];
}

export default function Clients({ isAdmin, me }: { isAdmin: boolean; me: Me }) {
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const qs = new URLSearchParams({ ...(q && { q }), ...(role && { role }) }).toString();
  const list = useData<UserRow[]>(`/admin/users?${qs}`, [qs]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const exportCsv = () => download('clients.csv', toCsv([
    ['First name', 'Last name', 'Email', 'Phone', 'Level', 'Role', 'Sessions', 'Spent', 'Package sessions', 'Joined'],
    ...(list.data ?? []).map((u) => [u.firstName, u.lastName, u.email, u.phone, LEVEL_FR[u.level], ROLE_FR[u.role], u.sessions, (u.spentCents / 100).toFixed(2), u.creditsLeft, dShort(u.createdAt)]),
  ]));

  return (
    <>
      <PageTitle title="Clients & staff" sub={`${list.data?.length ?? 0} account(s)`}>
        <button onClick={exportCsv} className="btn-ghost !py-2.5"><Download size={14} /> Export CSV</button>
        <button onClick={() => setCreating(true)} className="btn-orange !py-2.5"><UserPlus size={14} /> New account</button>
      </PageTitle>
      <div className="flex flex-wrap gap-2 mb-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, phone…" className="input !w-72" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="input !w-44"><option value="">All</option><option value="CLIENT">Clients</option><option value="COACH">Coaches</option><option value="ADMIN">Admins</option></select>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full">
          <thead><tr><th className="th">Name</th><th className="th">Contact</th><th className="th">Level</th><th className="th text-right">Sessions</th><th className="th text-right">Package</th><th className="th text-right">Spent</th><th className="th">Since</th></tr></thead>
          <tbody>
            {list.data?.map((u) => (
              <tr key={u.id} onClick={() => setOpenId(u.id)} className={`cursor-pointer hover:bg-court ${u.active ? '' : 'opacity-50'}`}>
                <td className="td font-bold whitespace-nowrap">{u.firstName} {u.lastName} {u.role !== 'CLIENT' && <span className="ml-1 text-[9px] font-black uppercase tracking-widest bg-navy text-white px-2 py-0.5 rounded-full">{ROLE_FR[u.role]}</span>}</td>
                <td className="td text-xs text-navy/60">{u.email}<br />{u.phone}</td>
                <td className="td text-xs font-semibold">{LEVEL_FR[u.level]}</td>
                <td className="td text-right font-bold">{u.sessions}</td>
                <td className="td text-right font-bold text-orange">{u.creditsLeft || '—'}</td>
                <td className="td text-right font-black">{money(u.spentCents)}</td>
                <td className="td text-xs whitespace-nowrap">{dShort(u.createdAt)}</td>
              </tr>
            ))}
            {!list.data?.length && <tr><td colSpan={7} className="td text-center py-10 text-navy/40">{list.loading ? <Spinner className="mx-auto" /> : 'No accounts'}</td></tr>}
          </tbody>
        </table>
      </div>
      <CreateUser open={creating} isAdmin={isAdmin} onClose={() => setCreating(false)} onDone={() => list.reload()} />
      {openId && <UserModal id={openId} isAdmin={isAdmin} me={me} onClose={() => setOpenId(null)} onChange={list.reload} />}
    </>
  );
}

function CreateUser({ open, isAdmin, onClose, onDone }: { open: boolean; isAdmin: boolean; onClose: () => void; onDone: () => void }) {
  const { busy, error, run } = useAction();
  const [temp, setTemp] = useState<string | null>(null);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const r = await run(() => api<{ tempPassword?: string }>('/admin/users', { body: { ...f, phone: f.phone || null, password: f.password || undefined } }));
    if (r) { onDone(); if (r.tempPassword) setTemp(r.tempPassword); else onClose(); }
  };
  return (
    <Modal open={open} onClose={() => { setTemp(null); onClose(); }} title="New account">
      {temp ? (
        <div className="space-y-4">
          <p className="font-semibold">Account created. Temporary password to give to the player:</p>
          <p className="text-2xl font-black tracking-wider bg-court rounded-xl p-4 text-center select-all">{temp}</p>
          <button onClick={() => { setTemp(null); onClose(); }} className="btn-navy w-full">OK</button>
        </div>
      ) : (
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          <Field label="First name"><input name="firstName" required className="input" /></Field>
          <Field label="Last name"><input name="lastName" required className="input" /></Field>
          <Field label="Email" className="col-span-2"><input name="email" type="email" required className="input" /></Field>
          <Field label="Phone"><input name="phone" className="input" /></Field>
          <Field label="Level"><select name="level" className="input">{Object.entries(LEVEL_FR).filter(([k]) => k !== 'ALL').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label="Role"><select name="role" className="input" disabled={!isAdmin}><option value="CLIENT">Client</option><option value="COACH">Coach</option><option value="ADMIN">Admin</option></select></Field>
          <Field label="Password (optional)"><input name="password" type="text" minLength={8} className="input" placeholder="generated if empty" /></Field>
          <div className="col-span-2 space-y-3"><ErrorBox>{error}</ErrorBox><button disabled={busy} className="btn-orange w-full">{busy ? <Spinner /> : 'Create'}</button></div>
        </form>
      )}
    </Modal>
  );
}

function UserModal({ id, isAdmin, me, onClose, onChange }: { id: string; isAdmin: boolean; me: Me; onClose: () => void; onChange: () => void }) {
  const u = useData<Detail>(`/admin/users/${id}`, [id]);
  const programs = useData<{ id: string; title: string }[]>('/admin/programs');
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const d = u.data;

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const body: Record<string, unknown> = { firstName: f.firstName, lastName: f.lastName, phone: f.phone || null, level: f.level, notes: f.notes || null };
    if (isAdmin && id !== me.id) body.role = f.role;
    if (isAdmin && f.password) body.password = f.password;
    if (await run(() => api(`/admin/users/${id}`, { method: 'PATCH', body }))) { setSaved(true); setTimeout(() => setSaved(false), 1500); onChange(); u.reload(); }
  };
  const grant = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (await run(() => api(`/admin/users/${id}/credits`, { body: { ...f, sessions: Number(f.sessions), validityDays: Number(f.validityDays) } }))) { u.reload(); onChange(); form.reset(); }
  };

  return (
    <Modal open onClose={onClose} title={d ? `${d.firstName} ${d.lastName}` : 'Client'} wide>
      {!d ? <Spinner /> : (
        <div className="grid lg:grid-cols-2 gap-6">
          <form onSubmit={save} className="grid grid-cols-2 gap-3 content-start">
            <p className="col-span-2 text-sm text-navy/60 font-semibold">{d.email} · joined {dShort(d.createdAt)}</p>
            <Field label="First name"><input name="firstName" defaultValue={d.firstName} className="input" /></Field>
            <Field label="Last name"><input name="lastName" defaultValue={d.lastName} className="input" /></Field>
            <Field label="Phone"><input name="phone" defaultValue={d.phone ?? ''} className="input" /></Field>
            <Field label="Level"><select name="level" defaultValue={d.level} className="input">{Object.entries(LEVEL_FR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
            {isAdmin && id !== me.id && <Field label="Role"><select name="role" defaultValue={d.role} className="input"><option value="CLIENT">Client</option><option value="COACH">Coach</option><option value="ADMIN">Admin</option></select></Field>}
            {isAdmin && <Field label="New password"><input name="password" minLength={8} className="input" placeholder="leave empty" /></Field>}
            <Field label="Coach notes (private)" className="col-span-2"><textarea name="notes" rows={4} defaultValue={d.notes ?? ''} className="input resize-none" placeholder="Work on backhand, tournament goal in March…" /></Field>
            <div className="col-span-2 flex items-center gap-3 flex-wrap">
              <button disabled={busy} className="btn-navy !py-2.5">{saved ? 'Saved ✓' : 'Save'}</button>
              {isAdmin && id !== me.id && <Toggle checked={d.active} label={d.active ? 'Account active' : 'Account disabled'} onChange={(v) => run(() => api(`/admin/users/${id}`, { method: 'PATCH', body: { active: v } })).then(() => { u.reload(); onChange(); })} />}
            </div>
            <div className="col-span-2"><ErrorBox>{error}</ErrorBox></div>
          </form>

          <div className="space-y-5">
            <div>
              <p className="label text-navy/40 mb-2">Package sessions</p>
              {d.credits.length ? d.credits.map((c) => (
                <div key={c.id} className="flex justify-between text-sm py-1.5 border-b border-gray-100">
                  <span className="font-bold">{c.program.title} <span className="text-navy/40 font-semibold">· {c.reason}</span></span>
                  <span className="font-black">{c.remaining}/{c.total} <span className="text-xs text-navy/40 font-semibold">{c.expiresAt ? `exp. ${dShort(c.expiresAt)}` : ''}</span></span>
                </div>
              )) : <p className="text-sm text-navy/40">None</p>}
              {isAdmin && (
                <form onSubmit={grant} className="grid grid-cols-4 gap-2 mt-3 bg-court rounded-xl p-3">
                  <select name="programId" className="input col-span-4">{programs.data?.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
                  <input name="sessions" type="number" min={1} defaultValue={1} className="input" title="Sessions" />
                  <input name="validityDays" type="number" min={1} defaultValue={90} className="input" title="Valid for (days)" />
                  <input name="reason" defaultValue="Courtesy credit" className="input col-span-2" />
                  <button disabled={busy} className="btn-sm col-span-4 justify-center"><Gift size={12} /> Give sessions</button>
                </form>
              )}
            </div>
            <div>
              <p className="label text-navy/40 mb-2">Latest bookings</p>
              <div className="max-h-48 overflow-y-auto">
                {d.bookings.map((b) => (
                  <div key={b.id} className="flex justify-between items-center text-sm py-1.5 border-b border-gray-100 gap-2">
                    <span><span className="font-bold">{dateTime(b.slot.startsAt)}</span> · {b.slot.program.title}</span><Status s={b.status} />
                  </div>
                ))}
                {!d.bookings.length && <p className="text-sm text-navy/40">None</p>}
              </div>
            </div>
            <div>
              <p className="label text-navy/40 mb-2">Payments</p>
              <div className="max-h-48 overflow-y-auto">
                {d.orders.filter((o) => o.status !== 'CANCELLED').map((o) => (
                  <div key={o.id} className="flex justify-between items-center text-sm py-1.5 border-b border-gray-100 gap-2">
                    <span className="truncate">{dShort(o.createdAt)} · {PROVIDER_FR[o.provider]}</span>
                    <span className="flex items-center gap-2 shrink-0"><Status s={o.status} /><b>{money(o.amountCents)}</b></span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
