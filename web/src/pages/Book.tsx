import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Clock, Lock, MapPin, User, Users } from 'lucide-react';
import { api, fmtDay, fmtTime, money, type Credit, type Program, type Slot } from '../lib/api';
import { useApp, useFetch } from '../lib/store';
import { startCheckout } from '../lib/checkout';
import PaymentPicker, { type PayChoice } from '../components/PaymentPicker';
import { Alert, Empty, PageHeader, Spinner } from '../components/ui';

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export default function Book() {
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const { user, config, openAuth } = useApp();
  const { data: programs } = useFetch<Program[]>('/programs');
  const program = programs?.find((p) => p.slug === params.get('program')) ?? programs?.[0];
  const { data: slots, loading } = useFetch<Slot[]>(program ? `/slots?programId=${program.id}` : null, [program?.id]);
  const [credits, setCredits] = useState<Credit[]>([]);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [pay, setPay] = useState<PayChoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (user) api<Credit[]>('/account/credits').then(setCredits).catch(() => {});
    else setCredits([]);
  }, [user]);

  const days = useMemo(() => {
    const out: { key: string; date: Date; count: number }[] = [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    for (let i = 0; i < 21; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      out.push({ key: dayKey(d), date: d, count: slots?.filter((s) => dayKey(new Date(s.startsAt)) === dayKey(d) && s.spotsLeft > 0).length ?? 0 });
    }
    return out;
  }, [slots]);

  useEffect(() => {
    setSlot(null);
    setDay(days.find((d) => d.count > 0)?.key ?? days[0]?.key ?? null);
  }, [days]);

  const creditsLeft = credits
    .filter((c) => c.program.id === program?.id && (!c.expiresAt || new Date(c.expiresAt) > new Date()))
    .reduce((a, c) => a + c.remaining, 0);

  useEffect(() => {
    const p = config?.payments;
    setPay(creditsLeft > 0 ? 'credit' : p?.stripe ? 'card' : p?.paypal ? 'paypal' : p?.demo ? 'demo' : null);
  }, [creditsLeft, program?.id, config]);

  const daySlots = slots?.filter((s) => dayKey(new Date(s.startsAt)) === day) ?? [];

  const confirm = async () => {
    if (!slot || !pay) return;
    if (!user) return openAuth();
    setBusy(true);
    setErr(null);
    try {
      const next = await startCheckout('slot', slot.id, pay);
      if (next) nav(next);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader eyebrow="Online Booking" title="Book your" accent="court time.">
        Pick a program, choose a slot and pay securely by debit card, Cash App or PayPal.
      </PageHeader>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-8 min-w-0">
          {/* Programme */}
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
            {programs?.map((p) => (
              <button key={p.id} onClick={() => setParams({ program: p.slug })} className={`shrink-0 rounded-2xl px-5 py-3 text-left border-2 transition-all ${program?.id === p.id ? 'border-navy bg-navy text-white' : 'border-gray-100 bg-white hover:border-navy/20'}`}>
                <span className="block font-black tracking-tight">{p.title}</span>
                <span className={`block label !tracking-widest ${program?.id === p.id ? 'text-orange' : 'text-navy/40'}`}>{money(p.priceCents)} · {p.durationLabel}</span>
              </button>
            ))}
          </div>

          {/* Jours */}
          <div>
            <p className="label text-navy/40 mb-3 flex items-center gap-2"><CalendarDays size={14} /> Choose a day</p>
            <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
              {days.map((d) => (
                <button
                  key={d.key}
                  disabled={!d.count}
                  onClick={() => { setDay(d.key); setSlot(null); }}
                  className={`shrink-0 w-[4.5rem] rounded-2xl py-3 text-center border-2 transition-all disabled:opacity-35 ${day === d.key ? 'border-orange bg-orange text-white' : 'border-gray-100 bg-white hover:border-orange/40'}`}
                >
                  <span className="block label !tracking-widest opacity-70">{d.date.toLocaleDateString('en-US', { weekday: 'short' })}</span>
                  <span className="block text-2xl font-black tracking-tighter">{d.date.getDate()}</span>
                  <span className="block text-[10px] font-bold opacity-70">{d.count ? `${d.count} open` : '—'}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Créneaux */}
          <div>
            <p className="label text-navy/40 mb-3 flex items-center gap-2"><Clock size={14} /> {day ? fmtDay(days.find((d) => d.key === day)!.date.toISOString()) : 'Available times'}</p>
            {loading ? (
              <div className="py-10 flex justify-center"><Spinner /></div>
            ) : daySlots.length ? (
              <div className="grid sm:grid-cols-2 gap-3">
                {daySlots.map((s) => (
                  <button
                    key={s.id}
                    disabled={!s.spotsLeft}
                    onClick={() => setSlot(s)}
                    className={`text-left rounded-2xl border-2 p-5 transition-all disabled:opacity-40 ${slot?.id === s.id ? 'border-orange bg-orange/5' : 'border-gray-100 bg-white hover:border-navy/20'}`}
                  >
                    <div className="flex justify-between items-baseline">
                      <span className="text-2xl font-black tracking-tighter">{fmtTime(s.startsAt)}</span>
                      <span className={`label !tracking-widest ${s.spotsLeft ? 'text-emerald-600' : 'text-red-500'}`}>
                        {s.spotsLeft ? (s.capacity === 1 ? 'Available' : `${s.spotsLeft} spots left`) : 'Full'}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-navy/60">
                      <span>until {fmtTime(s.endsAt)}</span>
                      {s.location && <span className="flex items-center gap-1"><MapPin size={12} className="text-orange" />{s.location.name}</span>}
                      {s.coach && <span className="flex items-center gap-1"><User size={12} className="text-orange" />Coach {s.coach}</span>}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <Empty title="No open slots this day">Try another day or <a href="/contact" className="text-orange font-bold">ask us for a custom time</a>.</Empty>
            )}
          </div>
        </div>

        {/* Récapitulatif */}
        <aside className="lg:col-span-4 min-w-0">
          <div className="card p-7 lg:sticky lg:top-28 space-y-6">
            <p className="label text-orange">Your session</p>
            <AnimatePresence mode="wait">
              {slot ? (
                <motion.div key={slot.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-2">
                  <p className="text-2xl font-black tracking-tighter">{slot.program.title}</p>
                  <p className="text-sm font-semibold text-navy/70 flex gap-2 items-center"><CalendarDays size={14} className="text-orange" />{fmtDay(slot.startsAt)}</p>
                  <p className="text-sm font-semibold text-navy/70 flex gap-2 items-center"><Clock size={14} className="text-orange" />{fmtTime(slot.startsAt)} – {fmtTime(slot.endsAt)}</p>
                  {slot.location && <p className="text-sm font-semibold text-navy/70 flex gap-2 items-center"><MapPin size={14} className="text-orange" />{slot.location.name}{slot.location.city ? `, ${slot.location.city}` : ''}</p>}
                  {program && program.capacity > 1 && <p className="text-sm font-semibold text-navy/70 flex gap-2 items-center"><Users size={14} className="text-orange" />Group of max {program.capacity}</p>}
                </motion.div>
              ) : (
                <motion.p key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-navy/50 font-semibold">Select a time slot to continue.</motion.p>
              )}
            </AnimatePresence>

            <div className="border-t border-dashed border-gray-200 pt-5 flex justify-between items-baseline">
              <span className="label text-navy/40">Total</span>
              <span className="text-4xl font-black tracking-tighter">{pay === 'credit' ? '1 session' : money(slot?.program.priceCents ?? program?.priceCents ?? 0)}</span>
            </div>

            <PaymentPicker config={config} value={pay} onChange={setPay} creditsLeft={creditsLeft} allowCredit />

            {err && <Alert>{err}</Alert>}
            <button onClick={confirm} disabled={!slot || (!!user && !pay) || busy} className="btn-orange w-full !py-4">
              {busy ? <Spinner /> : !user ? 'Sign in to book' : pay === 'credit' ? 'Confirm booking' : 'Continue to payment'}
            </button>
            <p className="text-[11px] text-navy/50 font-semibold flex gap-2"><Lock size={12} className="shrink-0 mt-0.5" />
              Payments are processed by Stripe and PayPal — we never see your card details. Free cancellation up to {config?.cancelHours ?? 24} h before (as a session credit).
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
