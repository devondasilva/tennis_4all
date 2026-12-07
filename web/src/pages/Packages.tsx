import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, X } from 'lucide-react';
import { money, type Package } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { startCheckout } from '../lib/checkout';
import PaymentPicker, { type PayChoice } from '../components/PaymentPicker';
import { Alert, PageHeader, Spinner } from '../components/ui';

export default function Packages() {
  const { data, loading } = useFetch<Package[]>('/packages');
  const { user, config, openAuth } = useApp();
  const [sel, setSel] = useState<Package | null>(null);
  const [pay, setPay] = useState<PayChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const nav = useNavigate();

  const buy = (p: Package) => {
    const go = () => { setSel(p); setPay(null); setErr(null); };
    if (!user) openAuth(go); else go();
  };
  const confirm = async () => {
    if (!sel || !pay) return;
    setBusy(true);
    setErr(null);
    try {
      const next = await startCheckout('package', sel.id, pay);
      if (next) nav(next);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  return (
    <>
      <PageHeader eyebrow="Save on every session" title="Session" accent="Packages.">
        Buy sessions in advance, then book each one in a click from the calendar. Unused sessions stay in your account until they expire.
      </PageHeader>
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {loading ? <div className="flex justify-center py-20"><Spinner /></div> : (
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {data?.map((p, i) => {
              const full = p.program.priceCents * p.sessions;
              const save = full > p.priceCents ? Math.round((1 - p.priceCents / full) * 100) : 0;
              return (
                <article key={p.id} className={`rounded-[1.75rem] p-7 flex flex-col border ${i === 1 ? 'bg-navy text-white border-navy' : 'bg-white border-gray-100'}`}>
                  <div className="flex justify-between items-start">
                    <p className={`label ${i === 1 ? 'text-orange' : 'text-navy/40'}`}>{p.program.title}</p>
                    {save > 0 && <span className="label !tracking-widest bg-orange text-white px-2.5 py-1 rounded-full">-{save}%</span>}
                  </div>
                  <h3 className="text-2xl font-black tracking-tighter mt-2">{p.name}</h3>
                  {p.description && <p className={`mt-2 text-sm ${i === 1 ? 'text-white/60' : 'text-navy/60'}`}>{p.description}</p>}
                  <p className="mt-6 text-5xl font-black tracking-tighter">{money(p.priceCents)}</p>
                  <p className={`label !tracking-widest mt-1 ${i === 1 ? 'text-white/50' : 'text-navy/40'}`}>{money(Math.round(p.priceCents / p.sessions))} / session</p>
                  <ul className="mt-6 space-y-2 text-sm font-semibold">
                    <li className="flex gap-2"><CheckCircle2 size={16} className="text-orange" />{p.sessions} sessions</li>
                    <li className="flex gap-2"><CheckCircle2 size={16} className="text-orange" />Valid {p.validityDays} days</li>
                    <li className="flex gap-2"><CheckCircle2 size={16} className="text-orange" />Book any open slot</li>
                  </ul>
                  <button onClick={() => buy(p)} className={`mt-auto pt-0 ${i === 1 ? 'btn-orange' : 'btn-navy'} w-full mt-8`}>Buy package</button>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {sel && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal>
          <div className="absolute inset-0 bg-navy/90 backdrop-blur-sm" onClick={() => !busy && setSel(null)} />
          <div className="relative bg-white w-full max-w-md rounded-[2rem] p-7 sm:p-9 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex justify-between items-start">
              <div>
                <p className="label text-orange">Checkout</p>
                <p className="text-2xl font-black tracking-tighter mt-1">{sel.name}</p>
                <p className="text-sm text-navy/60 font-semibold">{sel.program.title} · {sel.sessions} sessions</p>
              </div>
              <button onClick={() => setSel(null)} className="p-2 hover:bg-gray-100 rounded-full" aria-label="Close"><X size={20} /></button>
            </div>
            <div className="flex justify-between items-baseline border-y border-dashed border-gray-200 py-4">
              <span className="label text-navy/40">Total</span>
              <span className="text-4xl font-black tracking-tighter">{money(sel.priceCents)}</span>
            </div>
            <PaymentPicker config={config} value={pay} onChange={setPay} />
            {err && <Alert>{err}</Alert>}
            <button onClick={confirm} disabled={!pay || busy} className="btn-orange w-full !py-4">{busy ? <Spinner /> : 'Continue to payment'}</button>
          </div>
        </div>
      )}
    </>
  );
}
