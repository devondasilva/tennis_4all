import { useState } from 'react';
import { Check, Download, UserX, XCircle } from 'lucide-react';
import { api, dateTime, PROVIDER_FR, STATUS_FR } from '../api';
import { ErrorBox, PageTitle, Spinner, Status, useAction, useData } from '../components/ui';

interface Row {
  id: string; status: string; createdAt: string; creditId: string | null;
  user: { id: string; firstName: string; lastName: string; email: string };
  slot: { startsAt: string; program: { title: string; color: string }; location: { name: string } | null };
  order: { provider: string; status: string; amountCents: number } | null;
}

export function toCsv(rows: (string | number | null | undefined)[][]) {
  return rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
}
export function download(name: string, content: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }));
  a.download = name;
  a.click();
}

export default function Bookings() {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [period, setPeriod] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const now = new Date().toISOString();
  const qs = new URLSearchParams({ ...(status && { status }), ...(q && { q }), ...(period === 'upcoming' && { from: now }), ...(period === 'past' && { to: now }) });
  const list = useData<Row[]>(`/admin/bookings?${qs}`, [qs.toString()]);
  const { busy, error, run } = useAction();
  const act = async (fn: () => Promise<unknown>) => { if (await run(fn) !== undefined) list.reload(); };
  const rows = period === 'upcoming' ? [...(list.data ?? [])].reverse() : list.data ?? [];

  const exportCsv = () => download('reservations.csv', toCsv([
    ['Date', 'Programme', 'Lieu', 'Client', 'E-mail', 'Statut', 'Paiement'],
    ...rows.map((b) => [dateTime(b.slot.startsAt), b.slot.program.title, b.slot.location?.name, `${b.user.firstName} ${b.user.lastName}`, b.user.email, STATUS_FR[b.status], b.creditId ? 'Pack' : b.order ? PROVIDER_FR[b.order.provider] : 'Offert']),
  ]));

  return (
    <>
      <PageTitle title="Réservations" sub={`${rows.length} résultat(s)`}>
        <button onClick={exportCsv} className="btn-ghost !py-2.5"><Download size={14} /> Export CSV</button>
      </PageTitle>
      <div className="flex flex-wrap gap-2 mb-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un client…" className="input !w-64" />
        <select value={period} onChange={(e) => setPeriod(e.target.value as typeof period)} className="input !w-44"><option value="upcoming">À venir</option><option value="past">Passées</option><option value="all">Toutes</option></select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input !w-44">
          <option value="">Tous statuts</option>{['CONFIRMED', 'COMPLETED', 'NO_SHOW', 'CANCELLED'].map((s) => <option key={s} value={s}>{STATUS_FR[s]}</option>)}
        </select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      <div className="card overflow-x-auto mt-2">
        <table className="w-full">
          <thead><tr><th className="th">Séance</th><th className="th">Client</th><th className="th">Paiement</th><th className="th">Statut</th><th className="th text-right">Actions</th></tr></thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id}>
                <td className="td">
                  <div className="flex gap-3 items-center"><span className="w-1.5 h-9 rounded-full" style={{ backgroundColor: b.slot.program.color }} />
                    <div><p className="font-black whitespace-nowrap">{dateTime(b.slot.startsAt)}</p><p className="text-xs font-semibold text-navy/50">{b.slot.program.title}{b.slot.location ? ` · ${b.slot.location.name}` : ''}</p></div>
                  </div>
                </td>
                <td className="td"><p className="font-bold">{b.user.firstName} {b.user.lastName}</p><p className="text-xs text-navy/50">{b.user.email}</p></td>
                <td className="td text-xs font-semibold whitespace-nowrap">{b.creditId ? 'Pack' : b.order ? <>{PROVIDER_FR[b.order.provider]} <Status s={b.order.status} /></> : 'Offert'}</td>
                <td className="td"><Status s={b.status} /></td>
                <td className="td">
                  {b.status !== 'CANCELLED' && (
                    <div className="flex gap-1 justify-end">
                      <button disabled={busy} title="Présent" onClick={() => act(() => api(`/admin/bookings/${b.id}`, { method: 'PATCH', body: { status: 'COMPLETED' } }))} className="btn-sm"><Check size={12} /></button>
                      <button disabled={busy} title="Absent" onClick={() => act(() => api(`/admin/bookings/${b.id}`, { method: 'PATCH', body: { status: 'NO_SHOW' } }))} className="btn-sm"><UserX size={12} /></button>
                      <button disabled={busy} title="Annuler" onClick={() => {
                        if (!confirm('Annuler cette réservation ?')) return;
                        const giveCredit = confirm('Rendre une séance au joueur ?\nOK = oui · Annuler = non');
                        act(() => api(`/admin/bookings/${b.id}/cancel`, { body: { giveCredit } }));
                      }} className="btn-sm !text-red-600"><XCircle size={12} /></button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="td text-center py-10 text-navy/40">{list.loading ? <Spinner className="mx-auto" /> : 'Aucune réservation'}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
