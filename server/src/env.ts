import 'dotenv/config';

function req(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined || v === '') throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

const list = (v?: string) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  jwtSecret: req('JWT_SECRET', process.env.NODE_ENV === 'production' ? undefined : 'dev-secret-change-me'),
  webUrl: req('WEB_URL', 'http://localhost:5173'),
  adminUrl: req('ADMIN_URL', 'http://localhost:5174'),
  corsOrigins: list(process.env.CORS_ORIGINS),
  // ex. ^https://tennis-4all-[a-z0-9-]+\.vercel\.app$ pour les aperçus Vercel
  corsOriginRegex: process.env.CORS_ORIGIN_REGEX ? new RegExp(process.env.CORS_ORIGIN_REGEX) : null,
  currency: (process.env.CURRENCY ?? 'usd').toLowerCase(),

  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? '',
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
  // Moyens de paiement présentés dans Stripe Checkout (Cash App Pay = "cashapp")
  stripeMethods: list(process.env.STRIPE_PAYMENT_METHODS ?? 'card,cashapp'),

  paypalClientId: process.env.PAYPAL_CLIENT_ID ?? '',
  paypalSecret: process.env.PAYPAL_CLIENT_SECRET ?? '',
  paypalMode: (process.env.PAYPAL_MODE ?? 'sandbox') as 'sandbox' | 'live',

  // Sans clé Stripe/PayPal, permet de simuler les paiements (jamais en production)
  paymentsDemo: process.env.PAYMENTS_DEMO === 'true',

  holdMinutes: Number(process.env.BOOKING_HOLD_MINUTES ?? 35),
  cancelHours: Number(process.env.CANCEL_POLICY_HOURS ?? 24),
};

export const stripeEnabled = () => !!env.stripeSecretKey;
export const paypalEnabled = () => !!(env.paypalClientId && env.paypalSecret);

/** Adresse du site à utiliser pour les retours de paiement : l'origine de la requête si elle est autorisée. */
export function siteBase(origin?: string | null) {
  if (origin && ([env.webUrl, env.adminUrl, ...env.corsOrigins].includes(origin) || env.corsOriginRegex?.test(origin))) return origin;
  return env.webUrl;
}
