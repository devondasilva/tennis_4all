import { Router, raw } from 'express';
import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import { bookings, db, orders, packages, users, type Order } from '../db/index.js';
import { requireAuth } from '../auth.js';
import { env, paypalEnabled, siteBase, stripeEnabled } from '../env.js';
import { HttpError, fmtDate, found, parse } from '../util.js';
import { bookWithCredit, lockSlotForUser, markOrderPaid } from '../services/booking.js';
import { constructStripeEvent, createStripeCheckout, getStripeSessionStatus } from '../payments/stripe.js';
import { capturePaypalOrder, createPaypalOrder } from '../payments/paypal.js';

export const checkoutRouter = Router();

const checkoutSchema = z.object({
  type: z.enum(['slot', 'package']),
  id: z.string().min(1),
  provider: z.enum(['stripe', 'paypal', 'credit', 'demo']),
});

checkoutRouter.post('/', requireAuth, async (req, res) => {
  const { type, id, provider } = parse(checkoutSchema, req.body);
  const userId = req.user!.id;

  if (provider === 'credit') {
    if (type !== 'slot') throw new HttpError(400, 'A package cannot be paid with session credits');
    const booking = await bookWithCredit(userId, id);
    return res.status(201).json({ status: 'confirmed', bookingId: booking.id });
  }
  if (provider === 'stripe' && !stripeEnabled()) throw new HttpError(400, 'Card payment is unavailable');
  if (provider === 'paypal' && !paypalEnabled()) throw new HttpError(400, 'PayPal is unavailable');
  if (provider === 'demo' && !env.paymentsDemo) throw new HttpError(400, 'Demo mode is disabled');

  const dbProvider = provider === 'stripe' ? 'STRIPE' : provider === 'paypal' ? 'PAYPAL' : 'DEMO';

  // 1) Commande (et réservation bloquée) créées dans une transaction avec verrou
  const order: Order = await db.transaction(async (tx) => {
    if (type === 'slot') {
      const slot = await lockSlotForUser(tx, id, userId);
      const [o] = await tx
        .insert(orders)
        .values({
          kind: 'BOOKING',
          provider: dbProvider,
          userId,
          slotId: slot.id,
          amountCents: slot.program.priceCents,
          currency: env.currency,
          description: `${slot.program.title} — ${fmtDate(slot.startsAt)}${slot.location ? ` @ ${slot.location.name}` : ''}`,
        })
        .returning();
      await tx.insert(bookings).values({ userId, slotId: slot.id, orderId: o.id, status: 'PENDING' });
      return o;
    }
    const pkg = await tx.query.packages.findFirst({ where: and(eq(packages.id, id), eq(packages.active, true)), with: { program: true } });
    if (!pkg || !pkg.program.active) throw new HttpError(404, 'Package not found');
    const [o] = await tx
      .insert(orders)
      .values({
        kind: 'PACKAGE',
        provider: dbProvider,
        userId,
        packageId: pkg.id,
        amountCents: pkg.priceCents,
        currency: env.currency,
        description: `${pkg.name} — ${pkg.program.title} (${pkg.sessions} sessions)`,
      })
      .returning();
    return o;
  });

  // 2) Page de paiement chez le prestataire
  try {
    const user = found(await db.query.users.findFirst({ where: eq(users.id, userId) }), 'Account');
    let out: { url: string; ref: string | null };
    const base = siteBase(req.headers.origin);
    if (provider === 'stripe') out = await createStripeCheckout(order, user.email, base);
    else if (provider === 'paypal') out = await createPaypalOrder(order, base);
    else out = { url: `${base}/checkout/demo?order=${order.id}`, ref: null };
    await db.update(orders).set({ providerRef: out.ref }).where(eq(orders.id, order.id));
    res.status(201).json({ status: 'redirect', url: out.url, orderId: order.id });
  } catch (e) {
    console.error('checkout provider error', e);
    await db.update(bookings).set({ status: 'CANCELLED' }).where(eq(bookings.orderId, order.id));
    await db.update(orders).set({ status: 'FAILED' }).where(eq(orders.id, order.id));
    throw new HttpError(502, 'The payment service is not responding, please try again in a moment');
  }
});

async function ownOrder(orderId: string, userId: string) {
  const o = await db.query.orders.findFirst({ where: eq(orders.id, orderId) });
  if (!o || o.userId !== userId) throw new HttpError(404, 'Order not found');
  return o;
}

/** Statut d'une commande (au retour du paiement). Vérifie Stripe si besoin. */
checkoutRouter.get('/orders/:id', requireAuth, async (req, res) => {
  let o = await ownOrder(String(req.params.id), req.user!.id);
  if (o.status === 'PENDING' && o.provider === 'STRIPE' && o.providerRef) {
    const s = await getStripeSessionStatus(o.providerRef);
    if (s.paid) o = await markOrderPaid(o.id, s.txn);
  }
  const full = await db.query.orders.findFirst({
    where: eq(orders.id, o.id),
    with: {
      booking: { with: { slot: { with: { program: true, location: true } } } },
      package: { with: { program: true } },
    },
  });
  res.json(full);
});

checkoutRouter.post('/paypal/capture', requireAuth, async (req, res) => {
  const { orderId } = parse(z.object({ orderId: z.string() }), req.body);
  const o = await ownOrder(orderId, req.user!.id);
  if (o.status === 'PAID') return res.json(o);
  if (o.provider !== 'PAYPAL' || !o.providerRef) throw new HttpError(400, 'Not a PayPal order');
  const cap = await capturePaypalOrder(o.providerRef);
  if (!cap.paid) throw new HttpError(402, "The PayPal payment did not go through");
  res.json(await markOrderPaid(o.id, cap.txn));
});

checkoutRouter.post('/demo/:id/pay', requireAuth, async (req, res) => {
  if (!env.paymentsDemo) throw new HttpError(400, 'Demo mode is disabled');
  const o = await ownOrder(String(req.params.id), req.user!.id);
  if (o.provider !== 'DEMO') throw new HttpError(400, 'Not a demo order');
  res.json(await markOrderPaid(o.id, `demo_${Date.now()}`));
});

/** Webhook Stripe (corps brut obligatoire pour la signature). */
export const stripeWebhook = Router();
stripeWebhook.post('/', raw({ type: 'application/json' }), async (req, res) => {
  let event;
  try {
    event = constructStripeEvent(req.body as Buffer, String(req.headers['stripe-signature'] ?? ''));
  } catch (e) {
    console.warn('Stripe signature invalide', (e as Error).message);
    return res.status(400).send('bad signature');
  }
  if (event.type === 'checkout.session.completed' || event.type === 'checkout.session.async_payment_succeeded') {
    const s = event.data.object;
    const orderId = s.metadata?.orderId;
    if (orderId && s.payment_status === 'paid') {
      const pi = typeof s.payment_intent === 'string' ? s.payment_intent : (s.payment_intent?.id ?? null);
      await markOrderPaid(orderId, pi);
    }
  }
  if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
    const orderId = event.data.object.metadata?.orderId;
    if (orderId) {
      await db.update(bookings).set({ status: 'CANCELLED' }).where(and(eq(bookings.orderId, orderId), eq(bookings.status, 'PENDING')));
      await db.update(orders).set({ status: 'CANCELLED' }).where(and(eq(orders.id, orderId), eq(orders.status, 'PENDING')));
    }
  }
  res.json({ received: true });
});
