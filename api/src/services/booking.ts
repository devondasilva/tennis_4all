import { and, asc, count, eq, gt, gte, inArray, isNull, lt, or, sql, type SQL } from 'drizzle-orm';
import { bookings, credits, db, orders, packages, slots, type Tx } from '../db/index.js';
import { env } from '../env.js';
import { HttpError, found } from '../util.js';

const holdSince = () => new Date(Date.now() - env.holdMinutes * 60_000);

/** Condition SQL : réservations qui occupent une place (confirmées, ou en attente de paiement récente). */
export const takingSpot = (): SQL =>
  or(
    inArray(bookings.status, ['CONFIRMED', 'COMPLETED', 'NO_SHOW']),
    and(eq(bookings.status, 'PENDING'), gte(bookings.createdAt, holdSince())),
  )!;

export async function spotsTaken(tx: Tx | typeof db, slotId: string) {
  const [r] = await tx.select({ n: count() }).from(bookings).where(and(eq(bookings.slotId, slotId), takingSpot()));
  return r.n;
}

/** Places prises par créneau, pour une liste de créneaux. */
export async function takenMap(slotIds: string[]) {
  if (!slotIds.length) return new Map<string, number>();
  const rows = await db
    .select({ slotId: bookings.slotId, n: count() })
    .from(bookings)
    .where(and(inArray(bookings.slotId, slotIds), takingSpot()))
    .groupBy(bookings.slotId);
  return new Map(rows.map((r) => [r.slotId, r.n]));
}

/** Verrouille le créneau (FOR UPDATE) et vérifie qu'une place est libre pour ce joueur. */
export async function lockSlotForUser(tx: Tx, slotId: string, userId: string) {
  await tx.execute(sql`SELECT id FROM slots WHERE id = ${slotId} FOR UPDATE`);
  const slot = await tx.query.slots.findFirst({ where: eq(slots.id, slotId), with: { program: true, location: true } });
  if (!slot || slot.cancelled || !slot.program.active) throw new HttpError(404, 'Créneau indisponible');
  if (slot.startsAt <= new Date()) throw new HttpError(400, 'Ce créneau est déjà passé');

  const [mine] = await tx.select().from(bookings).where(and(eq(bookings.slotId, slotId), eq(bookings.userId, userId), takingSpot()));
  if (mine?.status === 'PENDING') {
    // Paiement abandonné puis relancé : on libère l'ancienne tentative
    await tx.update(bookings).set({ status: 'CANCELLED' }).where(eq(bookings.id, mine.id));
    if (mine.orderId) await tx.update(orders).set({ status: 'CANCELLED' }).where(eq(orders.id, mine.orderId));
  } else if (mine) {
    throw new HttpError(409, 'Tu as déjà réservé ce créneau');
  }
  if ((await spotsTaken(tx, slotId)) >= slot.capacity) throw new HttpError(409, 'Ce créneau est complet');
  return slot;
}

/** Réserve avec une séance de pack (celle qui expire en premier). */
export async function bookWithCredit(userId: string, slotId: string) {
  return db.transaction(async (tx) => {
    const slot = await lockSlotForUser(tx, slotId, userId);
    const [credit] = await tx
      .select()
      .from(credits)
      .where(
        and(
          eq(credits.userId, userId),
          eq(credits.programId, slot.programId),
          gt(credits.remaining, 0),
          or(isNull(credits.expiresAt), gt(credits.expiresAt, slot.startsAt)),
        ),
      )
      .orderBy(asc(credits.expiresAt))
      .limit(1)
      .for('update');
    if (!credit) throw new HttpError(400, 'Aucune séance disponible pour ce programme');
    await tx.update(credits).set({ remaining: sql`${credits.remaining} - 1` }).where(eq(credits.id, credit.id));
    const [b] = await tx.insert(bookings).values({ userId, slotId, creditId: credit.id, status: 'CONFIRMED' }).returning();
    return b;
  });
}

/** Marque une commande payée (idempotent) et active ce qu'elle débloque. */
export async function markOrderPaid(orderId: string, txn: string | null) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`);
    const order = found(await tx.query.orders.findFirst({ where: eq(orders.id, orderId) }), 'Commande');
    if (order.status === 'PAID' || order.status === 'REFUNDED') return order;

    const [paid] = await tx
      .update(orders)
      .set({ status: 'PAID', paidAt: new Date(), providerTxn: txn ?? order.providerTxn })
      .where(eq(orders.id, orderId))
      .returning();

    if (order.kind === 'BOOKING') {
      await tx.update(bookings).set({ status: 'CONFIRMED' }).where(eq(bookings.orderId, orderId));
    }
    if (order.kind === 'PACKAGE' && order.packageId) {
      const pkg = found(await tx.query.packages.findFirst({ where: eq(packages.id, order.packageId) }), 'Pack');
      await tx.insert(credits).values({
        userId: order.userId,
        programId: pkg.programId,
        packageId: pkg.id,
        orderId: order.id,
        total: pkg.sessions,
        remaining: pkg.sessions,
        reason: 'Pack',
        expiresAt: new Date(Date.now() + pkg.validityDays * 86_400_000),
      });
    }
    return paid;
  });
}

/**
 * Annule une réservation.
 * - payée avec un pack : la séance est rendue
 * - payée en ligne : 1 séance de crédit est offerte si `giveCredit`
 */
export async function cancelBooking(bookingId: string, opts: { giveCredit: boolean }) {
  return db.transaction(async (tx) => {
    const b = found(await tx.query.bookings.findFirst({ where: eq(bookings.id, bookingId), with: { slot: true, order: true } }), 'Réservation');
    if (b.status === 'CANCELLED') return b;
    if (b.creditId) {
      await tx.update(credits).set({ remaining: sql`${credits.remaining} + 1` }).where(eq(credits.id, b.creditId));
    } else if (opts.giveCredit && b.order?.status === 'PAID') {
      await tx.insert(credits).values({
        userId: b.userId,
        programId: b.slot.programId,
        total: 1,
        remaining: 1,
        reason: 'Annulation',
        expiresAt: new Date(Date.now() + 180 * 86_400_000),
      });
    }
    if (b.order?.status === 'PENDING') await tx.update(orders).set({ status: 'CANCELLED' }).where(eq(orders.id, b.order.id));
    const [out] = await tx.update(bookings).set({ status: 'CANCELLED' }).where(eq(bookings.id, bookingId)).returning();
    return out;
  });
}

/** Nettoyage périodique : commandes jamais payées après le délai de blocage. */
export async function expireStalePending() {
  const limit = new Date(Date.now() - (env.holdMinutes + 15) * 60_000);
  const stale = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.status, 'PENDING'), lt(orders.createdAt, limit), inArray(orders.provider, ['STRIPE', 'PAYPAL', 'DEMO'])));
  if (!stale.length) return 0;
  const ids = stale.map((o) => o.id);
  await db.transaction(async (tx) => {
    await tx.update(bookings).set({ status: 'CANCELLED' }).where(and(inArray(bookings.orderId, ids), eq(bookings.status, 'PENDING')));
    await tx.update(orders).set({ status: 'CANCELLED' }).where(inArray(orders.id, ids));
  });
  return ids.length;
}
