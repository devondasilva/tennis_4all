import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env, paypalEnabled, stripeEnabled } from './env.js';
import { errorHandler } from './util.js';
import { pool } from './db/index.js';
import { publicRouter } from './routes/public.js';
import { authRouter } from './routes/auth.js';
import { accountRouter } from './routes/account.js';
import { checkoutRouter, stripeWebhook } from './routes/checkout.js';
import { adminRouter } from './routes/admin.js';
import { expireStalePending } from './services/booking.js';

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => {
      const allowed = [env.webUrl, env.adminUrl, ...env.corsOrigins];
      cb(null, !origin || allowed.includes(origin) || !!env.corsOriginRegex?.test(origin));
    },
    credentials: false,
  }),
);

// Le webhook Stripe doit recevoir le corps brut : il passe AVANT express.json()
app.use('/api/webhooks/stripe', stripeWebhook);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ ok: true });
});
app.use('/api', publicRouter);
app.use('/api/auth', authRouter);
app.use('/api/account', accountRouter);
app.use('/api/checkout', checkoutRouter);
app.use('/api/admin', adminRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));
app.use(errorHandler);

export default app;

// Sur Vercel, l'app est servie par une fonction : pas de port ni de tâche de fond.
// (Les places non payées sont de toute façon ignorées après le délai de blocage.)
if (!process.env.VERCEL) {
  setInterval(() => expireStalePending().catch(console.error), 5 * 60_000);
  app.listen(env.port, () => {
    console.log(`🎾 API Tennis 4 All sur :${env.port}`);
    console.log(`   Stripe (carte + Cash App Pay) : ${stripeEnabled() ? 'actif' : 'non configuré'}`);
    console.log(`   PayPal : ${paypalEnabled() ? `actif (${env.paypalMode})` : 'non configuré'}`);
    if (env.paymentsDemo) console.log('   ⚠️  Mode paiement DÉMO activé');
  });
}
