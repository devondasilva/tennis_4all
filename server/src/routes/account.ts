import { Router } from 'express';
import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import { bookings, credits, db, orders } from '../db/index.js';
import { requireAuth } from '../auth.js';
import { env } from '../env.js';
import { HttpError } from '../util.js';
import { cancelBooking } from '../services/booking.js';

export const accountRouter = Router();
accountRouter.use(requireAuth);

accountRouter.get('/bookings', async (req, res) => {
  const rows = await db.query.bookings.findMany({
    where: and(eq(bookings.userId, req.user!.id), ne(bookings.status, 'PENDING')),
    with: {
      slot: {
        with: {
          program: { columns: { title: true, slug: true, color: true } },
          location: { columns: { name: true, city: true } },
          coach: { columns: { firstName: true, lastName: true } },
        },
      },
      order: { columns: { id: true, amountCents: true, provider: true, status: true } },
    },
  });
  rows.sort((a, b) => b.slot.startsAt.getTime() - a.slot.startsAt.getTime());
  res.json(rows);
});

accountRouter.post('/bookings/:id/cancel', async (req, res) => {
  const b = await db.query.bookings.findFirst({ where: eq(bookings.id, req.params.id), with: { slot: true } });
  if (!b || b.userId !== req.user!.id) throw new HttpError(404, 'Booking not found');
  if (b.status !== 'CONFIRMED') throw new HttpError(400, 'This booking can no longer be cancelled');
  const hoursLeft = (b.slot.startsAt.getTime() - Date.now()) / 3_600_000;
  if (hoursLeft < env.cancelHours) {
    throw new HttpError(400, `Cancellations are allowed up to ${env.cancelHours} hours before the session. Please contact us.`);
  }
  res.json(await cancelBooking(b.id, { giveCredit: true }));
});

accountRouter.get('/orders', async (req, res) => {
  res.json(
    await db.query.orders.findMany({
      where: and(eq(orders.userId, req.user!.id), inArray(orders.status, ['PAID', 'REFUNDED'])),
      orderBy: desc(orders.createdAt),
    }),
  );
});

accountRouter.get('/credits', async (req, res) => {
  res.json(
    await db.query.credits.findMany({
      where: eq(credits.userId, req.user!.id),
      with: { program: { columns: { id: true, title: true, slug: true } }, package: { columns: { name: true } } },
      orderBy: desc(credits.createdAt),
    }),
  );
});
