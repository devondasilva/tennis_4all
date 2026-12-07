import { useState, type FormEvent } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { api } from '../api';
import { ErrorBox, Field, PageTitle, Spinner, useAction, useData } from '../components/ui';

const fields: { key: string; label: string; long?: boolean; hint?: string }[] = [
  { key: 'siteName', label: 'Nom du site' },
  { key: 'announcement', label: 'Bandeau d’annonce (vide = masqué)', hint: 'ex. Holiday camp Dec 26–30 — 20% off!' },
  { key: 'heroTitle', label: 'Grand titre de l’accueil', hint: 'Le dernier mot s’affiche en orange' },
  { key: 'heroSubtitle', label: 'Sous-titre de l’accueil', long: true },
  { key: 'yearsCoaching', label: 'Chiffre « Years Pro Coaching »' },
  { key: 'playersCoached', label: 'Chiffre « Players Accelerated »' },
  { key: 'email', label: 'E-mail de contact' },
  { key: 'phone', label: 'Téléphone' },
  { key: 'hours', label: 'Horaires', long: true },
  { key: 'instagram', label: 'Lien Instagram' },
];

interface Config { payments: { stripe: boolean; stripeMethods: string[]; paypal: boolean; demo: boolean }; cancelHours: number }

export default function Settings() {
  const s = useData<Record<string, string>>('/admin/settings');
  const cfg = useData<Config>('/config');
  const { busy, error, run } = useAction();
  const [ok, setOk] = useState(false);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (await run(() => api('/admin/settings', { method: 'PUT', body: f }))) { setOk(true); setTimeout(() => setOk(false), 2000); }
  };

  const Pay = ({ on, label, sub }: { on: boolean; label: string; sub: string }) => (
    <div className="flex items-start gap-3 py-2">
      {on ? <CheckCircle2 className="text-emerald-500 shrink-0" size={20} /> : <XCircle className="text-gray-300 shrink-0" size={20} />}
      <div><p className="font-black">{label}</p><p className="text-xs text-navy/50 font-semibold">{sub}</p></div>
    </div>
  );

  return (
    <>
      <PageTitle title="Réglages du site" sub="Textes et coordonnées affichés sur le site public" />
      <div className="grid xl:grid-cols-3 gap-6">
        <form onSubmit={save} className="xl:col-span-2 card p-6 sm:p-8 grid sm:grid-cols-2 gap-4 content-start">
          {!s.data ? <Spinner /> : fields.map((f) => (
            <Field key={f.key} label={f.label} className={f.long ? 'sm:col-span-2' : ''}>
              {f.long ? <textarea name={f.key} rows={2} defaultValue={s.data![f.key] ?? ''} className="input resize-none" /> : <input name={f.key} defaultValue={s.data![f.key] ?? ''} className="input" placeholder={f.hint} />}
            </Field>
          ))}
          <div className="sm:col-span-2 space-y-3"><ErrorBox>{error}</ErrorBox><button disabled={busy} className="btn-navy">{busy ? <Spinner /> : ok ? 'Enregistré ✓' : 'Enregistrer'}</button></div>
        </form>
        <div className="card p-6 sm:p-8 h-fit">
          <p className="label text-navy/40 mb-3">Moyens de paiement</p>
          {cfg.data && <>
            <Pay on={cfg.data.payments.stripe} label="Carte de débit / crédit" sub="Via Stripe (+ Apple Pay / Google Pay)" />
            <Pay on={cfg.data.payments.stripe && cfg.data.payments.stripeMethods.includes('cashapp')} label="Cash App Pay" sub="Via Stripe — à activer aussi dans Stripe › Payment methods" />
            <Pay on={cfg.data.payments.paypal} label="PayPal" sub="Compte PayPal ou carte en invité" />
            {cfg.data.payments.demo && <p className="mt-3 text-xs font-bold bg-orange/10 text-orange rounded-xl p-3">Mode DÉMO actif : les paiements sont simulés. Mets PAYMENTS_DEMO=false en production.</p>}
            <p className="text-xs text-navy/50 font-semibold mt-4">Les clés se configurent dans le fichier <code>.env</code> du serveur (voir README). Annulation gratuite : {cfg.data.cancelHours} h avant.</p>
          </>}
        </div>
      </div>
    </>
  );
}
