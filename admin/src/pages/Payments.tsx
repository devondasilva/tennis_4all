import { useState } from 'react';
import { Banknote, Download, RotateCcw } from 'lucide-react';
import { api, dateTime, money, PROVIDER_FR, STATUS_FR } from '../api';
import { ErrorBox, PageTitle, Spinner, Status, useAction, useData } from '../components/ui';
import { download, toCsv } from './Bookings';

interface Row { id: string; kind: string; status: string; provider: string; amountCents: number; description: string; createdAt: string; paidAt: string | null; providerTxn: string | null; user: { firstName: string; lastName: string; email: string } }

export default function Payments() {
  const [status, setStatus] = useState('PAID');
  const [provider, setProvider] = useState('');
  const qs = new URLSearchParams({ ...(status && { status }), ...(provider && { provider }) }).toString();
  const list = useData<Row[]>(`/admin/orders?${qs}`, [qs]);
  const { busy, error, run } = useAction();
  const rows = list.data ?? [];
  const total = rows.filter((o) => o.status === 'PAID').reduce((a, o) => a + o.amountCents, 0);
  const act = async (fn: () => Promise<unknown>) => { if (await run(fn) !== undefined) list.reload(); };

  const exportCsv = () => download('paiements.csv', toCsv([
    ['Date', 'Client', 'E-mail', 'Description', 'Moyen', 'Statut', 'Montant', 'Référence'],
    ...rows.map((o) => [dateTime(o.paidAt ?? o.createdAt), `${o.user.firstName} ${o.user.lastName}`, o.user.email, o.description, PROVIDER_FR[o.provider], STATUS_FR[o.status], (o.amountCents / 100).toFixed(2), o.providerTxn]),
  ]));

  return (
    <>
      <PageTitle title="Paiements" sub={`${rows.length} opération(s) · ${money(total)} encaissés`}>
        <button onClick={exportCsv} className="btn-ghost !py-2.5"><Download size={14} /> Export CSV</button>
      </PageTitle>
      <div className="flex flex-wrap gap-2 mb-4">
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input !w-44">
          <option value="">Tous statuts</option>{['PAID', 'PENDING', 'REFUNDED', 'CANCELLED', 'FAILED'].map((s) => <option key={s} value={s}>{STATUS_FR[s]}</option>)}
        </select>
        <select value={provider} onChange={(e) => setProvider(e.target.value)} className="input !w-48">
          <option value="">Tous moyens</option>{Object.entries(PROVIDER_FR).filter(([k]) => k !== 'CREDIT').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <ErrorBox>{error}</ErrorBox>
      <div className="card overflow-x-auto mt-2">
        <table className="w-full">
          <thead><tr><th className="th">Date</th><th className="th">Client</th><th className="th">Description</th><th className="th">Moyen</th><th className="th">Statut</th><th className="th text-right">Montant</th><th className="th" /></tr></thead>
          <tbody>
            {rows.map((o) => (
              <tr key={o.id}>
                <td className="td text-xs font-semibold whitespace-nowrap">{dateTime(o.paidAt ?? o.createdAt)}</td>
                <td className="td"><p className="font-bold whitespace-nowrap">{o.user.firstName} {o.user.lastName}</p><p className="text-xs text-navy/50">{o.user.email}</p></td>
                <td className="td text-sm text-navy/70">{o.description}</td>
                <td className="td text-xs font-semibold whitespace-nowrap">{PROVIDER_FR[o.provider]}</td>
                <td className="td"><Status s={o.status} /></td>
                <td className="td text-right font-black whitespace-nowrap">{money(o.amountCents)}</td>
                <td className="td text-right">
                  {o.status === 'PENDING' && o.provider === 'CASH' && (
                    <button disabled={busy} onClick={() => act(() => api(`/admin/orders/${o.id}/mark-paid`, { body: {} }))} className="btn-sm"><Banknote size={12} /> Encaissé</button>
                  )}
                  {o.status === 'PAID' && (
                    <button disabled={busy} onClick={() => confirm(`Rembourser ${money(o.amountCents)} à ${o.user.firstName} ?${o.provider === 'STRIPE' || o.provider === 'PAYPAL' ? `\nLe remboursement part immédiatement via ${PROVIDER_FR[o.provider]}.` : '\nPaiement au club : rends l’argent en main propre.'}\nLa réservation / le pack associé sera annulé.`) && act(() => api(`/admin/orders/${o.id}/refund`, { body: {} }))} className="btn-sm !text-red-600"><RotateCcw size={12} /> Rembourser</button>
                  )}
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="td text-center py-10 text-navy/40">{list.loading ? <Spinner className="mx-auto" /> : 'Aucun paiement'}</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
