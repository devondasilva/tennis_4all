import type { Order } from '../db/index.js';
import { env } from '../env.js';

const base = () => (env.paypalMode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com');

let cached: { token: string; exp: number } | null = null;

async function token() {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token;
  const res = await fetch(`${base()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${env.paypalClientId}:${env.paypalSecret}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`PayPal auth ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return cached.token;
}

async function call<T>(path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
  const res = await fetch(`${base()}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await token()}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'PayPal-Request-Id': idempotencyKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as T;
  if (!res.ok) throw new Error(`PayPal ${path} ${res.status} ${JSON.stringify(data)}`);
  return data;
}

/** Crée une commande PayPal et renvoie le lien d'approbation (compte PayPal ou carte en invité). */
export async function createPaypalOrder(order: Order, base = env.webUrl) {
  const data = await call<{ id: string; links: { rel: string; href: string }[] }>(
    '/v2/checkout/orders',
    {
      intent: 'CAPTURE',
      purchase_units: [
        {
          reference_id: order.id,
          custom_id: order.id,
          description: order.description.slice(0, 127),
          amount: { currency_code: order.currency.toUpperCase(), value: (order.amountCents / 100).toFixed(2) },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: 'Tennis 4 All',
            user_action: 'PAY_NOW',
            shipping_preference: 'NO_SHIPPING',
            return_url: `${base}/checkout/paypal?order=${order.id}`,
            cancel_url: `${base}/checkout/cancel?order=${order.id}`,
          },
        },
      },
    },
    `create-${order.id}`,
  );
  const url = data.links.find((l) => l.rel === 'payer-action' || l.rel === 'approve')?.href;
  if (!url) throw new Error('Lien PayPal introuvable');
  return { url, ref: data.id };
}

export async function capturePaypalOrder(paypalOrderId: string) {
  const data = await call<{
    status: string;
    purchase_units: { payments?: { captures?: { id: string; status: string }[] } }[];
  }>(`/v2/checkout/orders/${paypalOrderId}/capture`, {}, `capture-${paypalOrderId}`);
  const capture = data.purchase_units?.[0]?.payments?.captures?.[0];
  return { paid: data.status === 'COMPLETED' && capture?.status === 'COMPLETED', txn: capture?.id ?? null };
}

export async function refundPaypal(captureId: string) {
  await call(`/v2/payments/captures/${captureId}/refund`, {}, `refund-${captureId}`);
}
