import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { and, asc, count, desc, eq, gte, ilike, inArray, lt, lte, ne, or, sum, type SQL } from 'drizzle-orm';
import {
  bookings, contactMessages, credits, db, locations, orders, packages, programs, settings, slots, users,
  type BookingStatus, type OrderStatus, type Provider,
} from '../db/index.js';
import { publicUser, requireAuth, requireRole } from '../auth.js';
import { env } from '../env.js';
import { HttpError, clubDate, clubTz, fmtDate, found, parse } from '../util.js';
import { bookWithCredit, cancelBooking, lockSlotForUser, markOrderPaid, takenMap } from '../services/booking.js';
import { refundStripe } from '../payments/stripe.js';
import { refundPaypal } from '../payments/paypal.js';

export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('ADMIN', 'COACH'));
const adminOnly = requireRole('ADMIN');

const pid = (v: unknown) => String(v);
const level = z.enum(['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']);
const DAY = 86_400_000;
// Jours et mois calculés dans le fuseau du club, quel que soit le fuseau du serveur
const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: clubTz() }).format(d);
const ymd = (d: Date) => dayKey(d).split('-').map(Number);
const startOfDay = (d = new Date()) => { const [y, m, dd] = ymd(d); return clubDate(y, m - 1, dd); };

/** Supprime si inutilisé, sinon archive (active = false). */
async function deleteOrArchive(run: () => Promise<unknown>, archive: () => Promise<unknown>) {
  try {
    await run();
    return { deleted: true };
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    if ((err.code ?? err.cause?.code) !== '23503') throw e;
    await archive();
    return { archived: true };
  }
}

/* ------------------------------ Tableau de bord ------------------------------ */
adminRouter.get('/stats', async (_req, res) => {
  const now = new Date();
  const monthStart = (() => { const [y, m] = ymd(now); return clubDate(y, m - 1, 1); })();
  const in7 = new Date(now.getTime() + 7 * DAY);
  const since30 = startOfDay(new Date(now.getTime() - 29 * DAY));
  const today = startOfDay();

  const [[rev], [clients], [newClients], [unread], recentOrders, paid30, slots7, todaySlots] = await Promise.all([
    db.select({ v: sum(orders.amountCents) }).from(orders).where(and(eq(orders.status, 'PAID'), gte(orders.paidAt, monthStart))),
    db.select({ n: count() }).from(users).where(eq(users.role, 'CLIENT')),
    db.select({ n: count() }).from(users).where(and(eq(users.role, 'CLIENT'), gte(users.createdAt, monthStart))),
    db.select({ n: count() }).from(contactMessages).where(eq(contactMessages.read, false)),
    db.query.orders.findMany({
      where: inArray(orders.status, ['PAID', 'REFUNDED']),
      orderBy: desc(orders.paidAt),
      limit: 6,
      with: { user: { columns: { firstName: true, lastName: true } } },
    }),
    db.select({ paidAt: orders.paidAt, amountCents: orders.amountCents }).from(orders).where(and(eq(orders.status, 'PAID'), gte(orders.paidAt, since30))),
    db.select({ id: slots.id, capacity: slots.capacity }).from(slots).where(and(eq(slots.cancelled, false), gte(slots.startsAt, now), lte(slots.startsAt, in7))),
    db.query.slots.findMany({
      where: and(eq(slots.cancelled, false), gte(slots.startsAt, today), lt(slots.startsAt, new Date(today.getTime() + DAY))),
      orderBy: asc(slots.startsAt),
      with: {
        program: { columns: { title: true, color: true } },
        location: { columns: { name: true } },
        bookings: {
          where: inArray(bookings.status, ['CONFIRMED', 'COMPLETED', 'NO_SHOW']),
          with: { user: { columns: { firstName: true, lastName: true } } },
        },
      },
    }),
  ]);

  const taken = await takenMap(slots7.map((s) => s.id));
  const taken7 = [...taken.values()].reduce((a, n) => a + n, 0);
  const capacity7 = slots7.reduce((a, s) => a + s.capacity, 0);
  const [upcoming] = slots7.length
    ? await db.select({ n: count() }).from(bookings).where(and(eq(bookings.status, 'CONFIRMED'), inArray(bookings.slotId, slots7.map((s) => s.id))))
    : [{ n: 0 }];

  const days = Array.from({ length: 30 }, (_, i) => ({ date: dayKey(new Date(since30.getTime() + i * DAY)), cents: 0 }));
  for (const o of paid30) {
    const d = days.find((x) => x.date === dayKey(o.paidAt!));
    if (d) d.cents += o.amountCents;
  }

  res.json({
    revenueMonthCents: Number(rev.v ?? 0),
    clients: clients.n,
    newClients: newClients.n,
    upcomingBookings: upcoming.n,
    occupancy7: capacity7 ? Math.round((taken7 / capacity7) * 100) : 0,
    unreadMessages: unread.n,
    revenue30: days,
    recentOrders,
    today: todaySlots,
  });
});

/* ------------------------------ Programmes ------------------------------ */
const programSchema = z.object({
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]+$/, 'lettres, chiffres et tirets'),
  title: z.string().trim().min(2),
  tagline: z.string().trim().default(''),
  description: z.string().trim().default(''),
  durationMin: z.coerce.number().int().min(15).max(4320),
  durationLabel: z.string().trim().min(1),
  intensity: z.string().trim().default('Medium'),
  priceCents: z.coerce.number().int().min(0),
  badge: z.string().trim().nullable().optional(),
  features: z.array(z.string().trim().min(1)).default([]),
  level: level.default('ALL'),
  capacity: z.coerce.number().int().min(1).max(200),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).default('#073743'),
  active: z.boolean().default(true),
  sortOrder: z.coerce.number().int().default(0),
});

adminRouter.get('/programs', async (_req, res) => {
  res.json(await db.query.programs.findMany({ orderBy: asc(programs.sortOrder) }));
});
adminRouter.post('/programs', adminOnly, async (req, res) => {
  const [p] = await db.insert(programs).values(parse(programSchema, req.body)).returning();
  res.status(201).json(p);
});
adminRouter.patch('/programs/:id', adminOnly, async (req, res) => {
  const [p] = await db.update(programs).set(parse(programSchema.partial(), req.body)).where(eq(programs.id, pid(req.params.id))).returning();
  res.json(found(p, 'Programme'));
});
adminRouter.delete('/programs/:id', adminOnly, async (req, res) => {
  const id = pid(req.params.id);
  res.json(await deleteOrArchive(
    () => db.delete(programs).where(eq(programs.id, id)),
    () => db.update(programs).set({ active: false }).where(eq(programs.id, id)),
  ));
});

/* ------------------------------ Packs ------------------------------ */
const packageSchema = z.object({
  name: z.string().trim().min(2),
  description: z.string().trim().nullable().optional(),
  sessions: z.coerce.number().int().min(1).max(200),
  priceCents: z.coerce.number().int().min(0),
  validityDays: z.coerce.number().int().min(1).max(1000),
  active: z.boolean().default(true),
  programId: z.string().min(1),
});

adminRouter.get('/packages', async (_req, res) => {
  res.json(await db.query.packages.findMany({ with: { program: { columns: { title: true } } }, orderBy: [asc(packages.programId), asc(packages.sessions)] }));
});
adminRouter.post('/packages', adminOnly, async (req, res) => {
  const [p] = await db.insert(packages).values(parse(packageSchema, req.body)).returning();
  res.status(201).json(p);
});
adminRouter.patch('/packages/:id', adminOnly, async (req, res) => {
  const [p] = await db.update(packages).set(parse(packageSchema.partial(), req.body)).where(eq(packages.id, pid(req.params.id))).returning();
  res.json(found(p, 'Pack'));
});
adminRouter.delete('/packages/:id', adminOnly, async (req, res) => {
  const id = pid(req.params.id);
  res.json(await deleteOrArchive(
    () => db.delete(packages).where(eq(packages.id, id)),
    () => db.update(packages).set({ active: false }).where(eq(packages.id, id)),
  ));
});

/* ------------------------------ Lieux ------------------------------ */
const locationSchema = z.object({
  name: z.string().trim().min(2),
  address: z.string().trim().nullable().optional(),
  city: z.string().trim().nullable().optional(),
  active: z.boolean().default(true),
});
adminRouter.get('/locations', async (_req, res) => {
  res.json(await db.query.locations.findMany({ orderBy: asc(locations.name) }));
});
adminRouter.post('/locations', adminOnly, async (req, res) => {
  const [l] = await db.insert(locations).values(parse(locationSchema, req.body)).returning();
  res.status(201).json(l);
});
adminRouter.patch('/locations/:id', adminOnly, async (req, res) => {
  const [l] = await db.update(locations).set(parse(locationSchema.partial(), req.body)).where(eq(locations.id, pid(req.params.id))).returning();
  res.json(found(l, 'Lieu'));
});
adminRouter.delete('/locations/:id', adminOnly, async (req, res) => {
  const id = pid(req.params.id);
  res.json(await deleteOrArchive(
    () => db.delete(locations).where(eq(locations.id, id)),
    () => db.update(locations).set({ active: false }).where(eq(locations.id, id)),
  ));
});

adminRouter.get('/coaches', async (_req, res) => {
  res.json(
    await db.query.users.findMany({
      where: and(inArray(users.role, ['COACH', 'ADMIN']), eq(users.active, true)),
      columns: { id: true, firstName: true, lastName: true },
    }),
  );
});

/* ------------------------------ Planning / créneaux ------------------------------ */
const slotBase = z.object({
  programId: z.string().min(1),
  locationId: z.string().nullable().optional(),
  coachId: z.string().nullable().optional(),
  durationMin: z.coerce.number().int().min(15).max(4320).optional(),
  capacity: z.coerce.number().int().min(1).max(200).optional(),
  notes: z.string().trim().nullable().optional(),
});

adminRouter.get('/slots', async (req, res) => {
  const q = parse(z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional(), programId: z.string().optional() }), req.query);
  const from = q.from ?? startOfDay();
  const to = q.to ?? new Date(from.getTime() + 7 * DAY);
  res.json(
    await db.query.slots.findMany({
      where: and(gte(slots.startsAt, from), lt(slots.startsAt, to), q.programId ? eq(slots.programId, q.programId) : undefined),
      orderBy: asc(slots.startsAt),
      with: {
        program: { columns: { title: true, color: true, priceCents: true } },
        location: { columns: { name: true } },
        coach: { columns: { firstName: true, lastName: true } },
        bookings: {
          where: ne(bookings.status, 'CANCELLED'),
          with: {
            user: { columns: { id: true, firstName: true, lastName: true, email: true, phone: true } },
            order: { columns: { provider: true, status: true } },
          },
        },
      },
    }),
  );
});

/** Crée un ou plusieurs créneaux (dates ISO calculées par le dashboard dans le fuseau du club). */
adminRouter.post('/slots', adminOnly, async (req, res) => {
  const d = parse(slotBase.extend({ starts: z.array(z.coerce.date()).min(1).max(500) }), req.body);
  const program = found(await db.query.programs.findFirst({ where: eq(programs.id, d.programId) }), 'Programme');
  const duration = d.durationMin ?? program.durationMin;
  const created = await db
    .insert(slots)
    .values(
      d.starts.map((s) => ({
        programId: program.id,
        locationId: d.locationId ?? null,
        coachId: d.coachId ?? null,
        notes: d.notes ?? null,
        capacity: d.capacity ?? program.capacity,
        startsAt: s,
        endsAt: new Date(s.getTime() + duration * 60_000),
      })),
    )
    .returning({ id: slots.id });
  res.status(201).json({ created: created.length });
});

adminRouter.patch('/slots/:id', adminOnly, async (req, res) => {
  const d = parse(slotBase.partial().extend({ startsAt: z.coerce.date().optional() }), req.body);
  const slot = found(await db.query.slots.findFirst({ where: eq(slots.id, pid(req.params.id)) }), 'Créneau');
  const startsAt = d.startsAt ?? slot.startsAt;
  const duration = d.durationMin ?? Math.round((slot.endsAt.getTime() - slot.startsAt.getTime()) / 60_000);
  const { durationMin: _omit, ...rest } = d;
  const [out] = await db
    .update(slots)
    .set({ ...rest, startsAt, endsAt: new Date(startsAt.getTime() + duration * 60_000) })
    .where(eq(slots.id, slot.id))
    .returning();
  res.json(out);
});

/** Annule un créneau (pluie, coach absent…) : chaque joueur récupère une séance. */
adminRouter.post('/slots/:id/cancel', adminOnly, async (req, res) => {
  const id = pid(req.params.id);
  const list = await db.select().from(bookings).where(and(eq(bookings.slotId, id), inArray(bookings.status, ['CONFIRMED', 'PENDING'])));
  for (const b of list) await cancelBooking(b.id, { giveCredit: true });
  await db.update(slots).set({ cancelled: true }).where(eq(slots.id, id));
  res.json({ cancelled: true, playersCredited: list.filter((b) => b.status === 'CONFIRMED').length });
});

adminRouter.delete('/slots/:id', adminOnly, async (req, res) => {
  const id = pid(req.params.id);
  const [r] = await db.select({ n: count() }).from(bookings).where(eq(bookings.slotId, id));
  if (r.n) throw new HttpError(400, 'Des réservations existent : annule le créneau plutôt');
  await db.delete(slots).where(eq(slots.id, id));
  res.json({ deleted: true });
});

/* ------------------------------ Réservations ------------------------------ */
const bookingStatus = z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']);

adminRouter.get('/bookings', async (req, res) => {
  const q = parse(z.object({ status: bookingStatus.optional(), from: z.coerce.date().optional(), to: z.coerce.date().optional(), q: z.string().trim().optional() }), req.query);
  const rows = await db.query.bookings.findMany({
    where: q.status ? eq(bookings.status, q.status as BookingStatus) : ne(bookings.status, 'PENDING'),
    orderBy: desc(bookings.createdAt),
    limit: 1000,
    with: {
      user: { columns: { id: true, firstName: true, lastName: true, email: true } },
      slot: { with: { program: { columns: { title: true, color: true } }, location: { columns: { name: true } } } },
      order: { columns: { id: true, provider: true, status: true, amountCents: true } },
    },
  });
  const term = q.q?.toLowerCase();
  const filtered = rows.filter(
    (b) =>
      (!q.from || b.slot.startsAt >= q.from) &&
      (!q.to || b.slot.startsAt <= q.to) &&
      (!term || `${b.user.firstName} ${b.user.lastName} ${b.user.email}`.toLowerCase().includes(term)),
  );
  filtered.sort((a, b) => b.slot.startsAt.getTime() - a.slot.startsAt.getTime());
  res.json(filtered.slice(0, 300));
});

/** Réservation manuelle par le coach (téléphone, sur place…). */
adminRouter.post('/bookings', async (req, res) => {
  const d = parse(z.object({ userId: z.string(), slotId: z.string(), payment: z.enum(['cash', 'credit', 'free', 'unpaid']) }), req.body);
  if (d.payment === 'credit') return res.status(201).json(await bookWithCredit(d.userId, d.slotId));
  const booking = await db.transaction(async (tx) => {
    const slot = await lockSlotForUser(tx, d.slotId, d.userId);
    let orderId: string | undefined;
    if (d.payment === 'cash' || d.payment === 'unpaid') {
      const [o] = await tx
        .insert(orders)
        .values({
          kind: 'BOOKING',
          provider: 'CASH',
          status: d.payment === 'cash' ? 'PAID' : 'PENDING',
          paidAt: d.payment === 'cash' ? new Date() : null,
          userId: d.userId,
          slotId: slot.id,
          amountCents: slot.program.priceCents,
          currency: env.currency,
          description: `${slot.program.title} — ${fmtDate(slot.startsAt)}${slot.location ? ` @ ${slot.location.name}` : ''} (at the club)`,
        })
        .returning();
      orderId = o.id;
    }
    const [b] = await tx.insert(bookings).values({ userId: d.userId, slotId: slot.id, orderId, status: 'CONFIRMED' }).returning();
    return b;
  });
  res.status(201).json(booking);
});

adminRouter.patch('/bookings/:id', async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['CONFIRMED', 'COMPLETED', 'NO_SHOW']) }), req.body);
  const [b] = await db.update(bookings).set({ status }).where(eq(bookings.id, pid(req.params.id))).returning();
  res.json(found(b, 'Réservation'));
});

adminRouter.post('/bookings/:id/cancel', async (req, res) => {
  const { giveCredit } = parse(z.object({ giveCredit: z.boolean().default(true) }), req.body ?? {});
  res.json(await cancelBooking(pid(req.params.id), { giveCredit }));
});

/* ------------------------------ Clients & équipe ------------------------------ */
adminRouter.get('/users', async (req, res) => {
  const q = parse(z.object({ q: z.string().trim().optional(), role: z.enum(['CLIENT', 'COACH', 'ADMIN']).optional() }), req.query);
  const conds: (SQL | undefined)[] = [q.role ? eq(users.role, q.role) : undefined];
  if (q.q) {
    const t = `%${q.q}%`;
    conds.push(or(ilike(users.firstName, t), ilike(users.lastName, t), ilike(users.email, t), ilike(users.phone, t)));
  }
  const rows = await db.query.users.findMany({
    where: and(...conds),
    orderBy: desc(users.createdAt),
    limit: 500,
    with: {
      bookings: { where: inArray(bookings.status, ['CONFIRMED', 'COMPLETED']), columns: { id: true } },
      orders: { where: eq(orders.status, 'PAID'), columns: { amountCents: true } },
      credits: { columns: { remaining: true, expiresAt: true } },
    },
  });
  const now = new Date();
  res.json(
    rows.map(({ bookings: b, orders: o, credits: c, ...u }) => ({
      ...publicUser(u),
      notes: u.notes,
      sessions: b.length,
      spentCents: o.reduce((a, x) => a + x.amountCents, 0),
      creditsLeft: c.filter((x) => !x.expiresAt || x.expiresAt > now).reduce((a, x) => a + x.remaining, 0),
    })),
  );
});

adminRouter.get('/users/:id', async (req, res) => {
  const u = found(
    await db.query.users.findFirst({
      where: eq(users.id, pid(req.params.id)),
      columns: { passwordHash: false },
      with: {
        bookings: { orderBy: desc(bookings.createdAt), limit: 100, with: { slot: { with: { program: { columns: { title: true } }, location: { columns: { name: true } } } } } },
        orders: { orderBy: desc(orders.createdAt), limit: 100 },
        credits: { orderBy: desc(credits.createdAt), with: { program: { columns: { title: true } } } },
      },
    }),
    'Client',
  );
  res.json(u);
});

const userSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  firstName: z.string().trim().min(1),
  lastName: z.string().trim().min(1),
  phone: z.string().trim().nullable().optional(),
  role: z.enum(['CLIENT', 'COACH', 'ADMIN']).default('CLIENT'),
  level: level.default('BEGINNER'),
  notes: z.string().nullable().optional(),
  active: z.boolean().default(true),
  password: z.string().min(8).optional(),
});

adminRouter.post('/users', async (req, res) => {
  const { password, ...d } = parse(userSchema, req.body);
  if (d.role !== 'CLIENT' && req.user!.role !== 'ADMIN') throw new HttpError(403, 'Seul un admin crée des comptes équipe');
  const pwd = password ?? Math.random().toString(36).slice(2, 10) + 'T4a!';
  const [u] = await db.insert(users).values({ ...d, passwordHash: await bcrypt.hash(pwd, 10) }).returning();
  res.status(201).json({ user: publicUser(u), tempPassword: password ? undefined : pwd });
});

adminRouter.patch('/users/:id', async (req, res) => {
  const { password, ...d } = parse(userSchema.partial(), req.body);
  const id = pid(req.params.id);
  if ((d.role || d.active === false || password) && req.user!.role !== 'ADMIN') throw new HttpError(403, 'Action réservée aux admins');
  if (id === req.user!.id && ((d.role && d.role !== 'ADMIN') || d.active === false)) throw new HttpError(400, 'Tu ne peux pas retirer ton propre accès');
  const [u] = await db
    .update(users)
    .set({ ...d, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) })
    .where(eq(users.id, id))
    .returning();
  res.json(publicUser(found(u, 'Client')));
});

adminRouter.post('/users/:id/credits', adminOnly, async (req, res) => {
  const d = parse(
    z.object({ programId: z.string(), sessions: z.coerce.number().int().min(1).max(200), reason: z.string().trim().default('Geste commercial'), validityDays: z.coerce.number().int().min(1).default(90) }),
    req.body,
  );
  const [c] = await db
    .insert(credits)
    .values({ userId: pid(req.params.id), programId: d.programId, total: d.sessions, remaining: d.sessions, reason: d.reason, expiresAt: new Date(Date.now() + d.validityDays * DAY) })
    .returning();
  res.status(201).json(c);
});

adminRouter.patch('/credits/:id', adminOnly, async (req, res) => {
  const d = parse(z.object({ remaining: z.coerce.number().int().min(0), expiresAt: z.coerce.date().nullable().optional() }), req.body);
  const [c] = await db.update(credits).set(d).where(eq(credits.id, pid(req.params.id))).returning();
  res.json(found(c, 'Crédit'));
});

/* ------------------------------ Paiements ------------------------------ */
adminRouter.get('/orders', adminOnly, async (req, res) => {
  const q = parse(
    z.object({ status: z.enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED']).optional(), provider: z.enum(['STRIPE', 'PAYPAL', 'CASH', 'CREDIT', 'DEMO']).optional() }),
    req.query,
  );
  res.json(
    await db.query.orders.findMany({
      where: and(q.status ? eq(orders.status, q.status as OrderStatus) : undefined, q.provider ? eq(orders.provider, q.provider as Provider) : undefined),
      orderBy: desc(orders.createdAt),
      limit: 500,
      with: { user: { columns: { id: true, firstName: true, lastName: true, email: true } } },
    }),
  );
});

/** Encaissement au club d'une commande en attente. */
adminRouter.post('/orders/:id/mark-paid', adminOnly, async (req, res) => {
  const o = found(await db.query.orders.findFirst({ where: eq(orders.id, pid(req.params.id)) }), 'Commande');
  if (o.status !== 'PENDING') throw new HttpError(400, 'Commande déjà traitée');
  await db.update(orders).set({ provider: 'CASH' }).where(eq(orders.id, o.id));
  res.json(await markOrderPaid(o.id, `cash_${Date.now()}`));
});

/** Remboursement intégral via Stripe / PayPal (ou simplement noté pour le cash). */
adminRouter.post('/orders/:id/refund', adminOnly, async (req, res) => {
  const o = found(await db.query.orders.findFirst({ where: eq(orders.id, pid(req.params.id)), with: { booking: true, credit: true } }), 'Commande');
  if (o.status !== 'PAID') throw new HttpError(400, 'Seule une commande payée peut être remboursée');
  if (o.provider === 'STRIPE') {
    if (!o.providerTxn) throw new HttpError(400, 'Paiement Stripe introuvable');
    await refundStripe(o.providerTxn);
  } else if (o.provider === 'PAYPAL') {
    if (!o.providerTxn) throw new HttpError(400, 'Capture PayPal introuvable');
    await refundPaypal(o.providerTxn);
  }
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ status: 'REFUNDED', refundedAt: new Date() }).where(eq(orders.id, o.id));
    if (o.booking && o.booking.status !== 'CANCELLED') await tx.update(bookings).set({ status: 'CANCELLED' }).where(eq(bookings.id, o.booking.id));
    if (o.credit) await tx.update(credits).set({ remaining: 0 }).where(eq(credits.id, o.credit.id));
  });
  res.json({ refunded: true });
});

/* ------------------------------ Messages ------------------------------ */
adminRouter.get('/messages', async (_req, res) => {
  res.json(await db.query.contactMessages.findMany({ orderBy: desc(contactMessages.createdAt), limit: 300 }));
});
adminRouter.patch('/messages/:id', async (req, res) => {
  const [m] = await db.update(contactMessages).set(parse(z.object({ read: z.boolean() }), req.body)).where(eq(contactMessages.id, pid(req.params.id))).returning();
  res.json(found(m, 'Message'));
});
adminRouter.delete('/messages/:id', adminOnly, async (req, res) => {
  await db.delete(contactMessages).where(eq(contactMessages.id, pid(req.params.id)));
  res.json({ deleted: true });
});

/* ------------------------------ Réglages du site ------------------------------ */
adminRouter.get('/settings', async (_req, res) => {
  const rows = await db.select().from(settings);
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});
adminRouter.put('/settings', adminOnly, async (req, res) => {
  const data = parse(z.record(z.string().max(60), z.string().max(5000)), req.body);
  await db.transaction(async (tx) => {
    for (const [key, value] of Object.entries(data)) {
      await tx.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
    }
  });
  res.json({ ok: true });
});
