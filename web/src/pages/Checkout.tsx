import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, FlaskConical, XCircle } from 'lucide-react';
import { api, fmtDay, fmtTime, money } from '../lib/api';
import { useApp } from '../lib/store';
import { Alert, Spinner } from '../components/ui';

interface FullOrder {
  id: string; status: string; kind: 'BOOKING' | 'PACKAGE'; amountCents: number; description: string; provider: string;
  booking: { status: string; slot: { startsAt: string; endsAt: string; program: { title: string }; location: { name: string } | null } } | null;
  package: { name: string; sessions: number; program: { title: string } } | null;
}

function Shell({ children }: { children: ReactNode }) {
  return <div className="max-w-xl mx-auto px-4 sm:px-6 py-16"><div className="card p-8 sm:p-12 text-center space-y-5">{children}</div></div>;
}

/** Retour de paiement (Stripe / démo) ou réservation par crédit. */
export function CheckoutSuccess() {
  const [q] = useSearchParams();
  const orderId = q.get('order');
  const [order, setOrder] = useState<FullOrder | null>(null);
  const [tries, setTries] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const { ready, user } = useApp();

  useEffect(() => {
    if (!orderId || !ready || !user) return;
    let stop = false;
    api<FullOrder>(`/checkout/orders/${orderId}`)
      .then((o) => {
        if (stop) return;
        setOrder(o);
        if (o.status === 'PENDING' && tries < 10) setTimeout(() => setTries((t) => t + 1), 2000); // attente du webhook
      })
      .catch((e) => setErr(e.message));
    return () => { stop = true; };
  }, [orderId, tries, ready, user]);

  if (!orderId) {
    return (
      <Shell>
        <CheckCircle2 size={56} className="mx-auto text-emerald-500" />
        <h1 className="text-4xl font-black tracking-tighter">You're booked!</h1>
        <p className="text-navy/60">One session was used from your package. See you on court.</p>
        <Link to="/account" className="btn-navy">View my bookings</Link>
      </Shell>
    );
  }
  if (err) return <Shell><Alert>{err}</Alert><Link to="/account" className="btn-ghost">My account</Link></Shell>;
  if (!order || (order.status === 'PENDING' && tries < 10)) {
    return <Shell><Spinner className="mx-auto text-orange" /><p className="font-bold">Confirming your payment…</p></Shell>;
  }
  if (order.status !== 'PAID') {
    return (
      <Shell>
        <XCircle size={56} className="mx-auto text-orange" />
        <h1 className="text-3xl font-black tracking-tighter">Payment not confirmed yet</h1>
        <p className="text-navy/60">If you were charged, your booking will appear in your account within a few minutes. Otherwise, please try again.</p>
        <Link to="/book" className="btn-navy">Back to booking</Link>
      </Shell>
    );
  }
  return (
    <Shell>
      <CheckCircle2 size={56} className="mx-auto text-emerald-500" />
      <p className="label text-orange">Payment received · {money(order.amountCents)}</p>
      <h1 className="text-4xl font-black tracking-tighter">{order.kind === 'BOOKING' ? "You're booked!" : 'Package activated!'}</h1>
      {order.booking && (
        <div className="bg-court rounded-2xl p-5 text-left space-y-1">
          <p className="font-black text-lg">{order.booking.slot.program.title}</p>
          <p className="text-sm font-semibold text-navy/70">{fmtDay(order.booking.slot.startsAt)} · {fmtTime(order.booking.slot.startsAt)} – {fmtTime(order.booking.slot.endsAt)}</p>
          {order.booking.slot.location && <p className="text-sm font-semibold text-navy/70">{order.booking.slot.location.name}</p>}
        </div>
      )}
      {order.package && <p className="text-navy/60">{order.package.sessions} sessions of {order.package.program.title} are now in your account. Book them anytime.</p>}
      <div className="flex gap-3 justify-center flex-wrap">
        <Link to="/account" className="btn-navy">My account</Link>
        <Link to="/book" className="btn-ghost">Book another</Link>
      </div>
    </Shell>
  );
}

/** Retour PayPal : on capture le paiement. */
export function CheckoutPaypal() {
  const [q] = useSearchParams();
  const nav = useNavigate();
  const { ready, user } = useApp();
  const [err, setErr] = useState<string | null>(null);
  const once = useRef(false);
  const orderId = q.get('order');

  useEffect(() => {
    if (!orderId || !ready || !user || once.current) return;
    once.current = true;
    api('/checkout/paypal/capture', { body: { orderId } })
      .then(() => nav(`/checkout/success?order=${orderId}`, { replace: true }))
      .catch((e) => setErr(e.message));
  }, [orderId, ready, user, nav]);

  return (
    <Shell>
      {err ? (<><Alert>{err}</Alert><Link to="/book" className="btn-navy">Back to booking</Link></>) : (<><Spinner className="mx-auto text-orange" /><p className="font-bold">Finalizing your PayPal payment…</p></>)}
    </Shell>
  );
}

export function CheckoutCancel() {
  return (
    <Shell>
      <XCircle size={56} className="mx-auto text-navy/30" />
      <h1 className="text-3xl font-black tracking-tighter">Payment cancelled</h1>
      <p className="text-navy/60">No charge was made. Your slot is held for a few minutes if you'd like to try again.</p>
      <Link to="/book" className="btn-orange">Back to booking</Link>
    </Shell>
  );
}

/** Écran de paiement simulé (uniquement si PAYMENTS_DEMO=true côté API). */
export function CheckoutDemo() {
  const [q] = useSearchParams();
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const orderId = q.get('order');
  const pay = async () => {
    setBusy(true);
    try {
      await api(`/checkout/demo/${orderId}/pay`, { body: {} });
      nav(`/checkout/success?order=${orderId}`, { replace: true });
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <Shell>
      <FlaskConical size={48} className="mx-auto text-orange" />
      <h1 className="text-3xl font-black tracking-tighter">Demo payment</h1>
      <p className="text-navy/60">This simulates Stripe / PayPal while no payment keys are configured. No money moves.</p>
      {err && <Alert>{err}</Alert>}
      <div className="flex gap-3 justify-center">
        <button onClick={pay} disabled={busy} className="btn-orange">{busy ? <Spinner /> : 'Simulate successful payment'}</button>
        <Link to={`/checkout/cancel?order=${orderId}`} className="btn-ghost">Cancel</Link>
      </div>
    </Shell>
  );
}
