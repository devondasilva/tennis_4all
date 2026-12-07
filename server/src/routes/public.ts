import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { and, asc, eq, gte, lte } from 'drizzle-orm';
import { contactMessages, db, locations, packages, programs, settings, slots } from '../db/index.js';
import { env, paypalEnabled, stripeEnabled } from '../env.js';
import { found, parse } from '../util.js';
import { takenMap } from '../services/booking.js';

export const publicRouter = Router();

publicRouter.get('/config', (_req, res) => {
  res.json({
    currency: env.currency,
    cancelHours: env.cancelHours,
    payments: { stripe: stripeEnabled(), stripeMethods: env.stripeMethods, paypal: paypalEnabled(), demo: env.paymentsDemo },
  });
});

publicRouter.get('/settings', async (_req, res) => {
  const rows = await db.select().from(settings);
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

publicRouter.get('/programs', async (_req, res) => {
  res.json(await db.query.programs.findMany({ where: eq(programs.active, true), orderBy: asc(programs.sortOrder) }));
});

publicRouter.get('/programs/:slug', async (req, res) => {
  const p = await db.query.programs.findFirst({
    where: and(eq(programs.slug, req.params.slug), eq(programs.active, true)),
    with: { packages: { where: eq(packages.active, true), orderBy: asc(packages.sessions) } },
  });
  res.json(found(p, 'Programme'));
});

publicRouter.get('/packages', async (_req, res) => {
  const rows = await db.query.packages.findMany({
    where: eq(packages.active, true),
    with: { program: { columns: { id: true, title: true, slug: true, priceCents: true, color: true, active: true, sortOrder: true } } },
    orderBy: asc(packages.sessions),
  });
  res.json(rows.filter((p) => p.program.active).sort((a, b) => a.program.sortOrder - b.program.sortOrder));
});

publicRouter.get('/locations', async (_req, res) => {
  res.json(await db.query.locations.findMany({ where: eq(locations.active, true), orderBy: asc(locations.name) }));
});

const slotQuery = z.object({
  programId: z.string().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

publicRouter.get('/slots', async (req, res) => {
  const q = parse(slotQuery, req.query);
  const now = new Date();
  const from = q.from && q.from > now ? q.from : now;
  const to = q.to ?? new Date(from.getTime() + 21 * 86_400_000);
  const rows = await db.query.slots.findMany({
    where: and(
      eq(slots.cancelled, false),
      gte(slots.startsAt, from),
      lte(slots.startsAt, to),
      q.programId ? eq(slots.programId, q.programId) : undefined,
    ),
    with: {
      program: { columns: { id: true, title: true, slug: true, priceCents: true, color: true, active: true } },
      location: { columns: { id: true, name: true, city: true } },
      coach: { columns: { firstName: true, lastName: true } },
    },
    orderBy: asc(slots.startsAt),
    limit: 500,
  });
  const visible = rows.filter((s) => s.program.active);
  const taken = await takenMap(visible.map((s) => s.id));
  res.json(
    visible.map(({ coach, ...s }) => ({
      ...s,
      coach: coach ? `${coach.firstName} ${coach.lastName.charAt(0)}.` : null,
      spotsLeft: Math.max(0, s.capacity - (taken.get(s.id) ?? 0)),
    })),
  );
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().max(40).optional(),
  level: z.string().trim().max(80).optional(),
  program: z.string().trim().max(120).optional(),
  message: z.string().trim().min(5).max(4000),
});

publicRouter.post('/contact', rateLimit({ windowMs: 15 * 60_000, limit: 10 }), async (req, res) => {
  await db.insert(contactMessages).values(parse(contactSchema, req.body));
  res.status(201).json({ ok: true });
});
