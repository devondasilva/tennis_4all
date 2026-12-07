import Stripe from 'stripe';
import type { Order } from '../db/index.js';
import { env } from '../env.js';

let client: Stripe | null = null;
export const stripe = () => {
  if (!env.stripeSecretKey) throw new Error('Stripe is not configured');
  client ??= new Stripe(env.stripeSecretKey);
  return client;
};

/**
 * Crée une page de paiement Stripe Checkout.
 * Moyens proposés : carte (débit/crédit, Apple Pay, Google Pay) + Cash App Pay.
 */
export async function createStripeCheckout(order: Order, email: string, base = env.webUrl) {
  const expires = Math.floor(Date.now() / 1000) + Math.max(env.holdMinutes, 30) * 60;
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    // Filtre sur les moyens activés dans Stripe > Settings > Payment methods (active Cash App Pay là-bas)
    allowed_payment_method_types: env.stripeMethods as Stripe.Checkout.SessionCreateParams.AllowedPaymentMethodType[],
    customer_email: email,
    client_reference_id: order.id,
    metadata: { orderId: order.id },
    payment_intent_data: { metadata: { orderId: order.id } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: order.currency,
          unit_amount: order.amountCents,
          product_data: { name: order.description },
        },
      },
    ],
    expires_at: expires,
    success_url: `${base}/checkout/success?order=${order.id}`,
    cancel_url: `${base}/checkout/cancel?order=${order.id}`,
  });
  return { url: session.url!, ref: session.id };
}

/** Vérifie une session (utile si le webhook n'est pas encore configuré). */
export async function getStripeSessionStatus(sessionId: string) {
  const s = await stripe().checkout.sessions.retrieve(sessionId);
  const pi = typeof s.payment_intent === 'string' ? s.payment_intent : s.payment_intent?.id;
  return { paid: s.payment_status === 'paid', expired: s.status === 'expired', txn: pi ?? null };
}

export async function refundStripe(paymentIntentId: string) {
  await stripe().refunds.create({ payment_intent: paymentIntentId });
}

export function constructStripeEvent(raw: Buffer, signature: string) {
  return stripe().webhooks.constructEvent(raw, signature, env.stripeWebhookSecret);
}
