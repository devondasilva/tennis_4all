// Tennis 4 All — modèle de données (Drizzle ORM / PostgreSQL)
import { relations } from 'drizzle-orm';
import { boolean, index, integer, pgEnum, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { randomUUID } from 'node:crypto';

const id = () => text('id').primaryKey().$defaultFn(() => randomUUID());
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

export const roleEnum = pgEnum('role', ['CLIENT', 'COACH', 'ADMIN']);
export const levelEnum = pgEnum('level', ['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']);
export const bookingStatusEnum = pgEnum('booking_status', ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']);
export const orderStatusEnum = pgEnum('order_status', ['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED']);
export const orderKindEnum = pgEnum('order_kind', ['BOOKING', 'PACKAGE']);
// STRIPE = carte débit/crédit + Cash App Pay ; CASH = payé au club ; CREDIT = séance d'un pack ; DEMO = test
export const providerEnum = pgEnum('payment_provider', ['STRIPE', 'PAYPAL', 'CASH', 'CREDIT', 'DEMO']);

export type Role = (typeof roleEnum.enumValues)[number];
export type BookingStatus = (typeof bookingStatusEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type Provider = (typeof providerEnum.enumValues)[number];

export const users = pgTable('users', {
  id: id(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  phone: text('phone'),
  role: roleEnum('role').notNull().default('CLIENT'),
  level: levelEnum('level').notNull().default('BEGINNER'),
  notes: text('notes'),
  active: boolean('active').notNull().default(true),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const locations = pgTable('locations', {
  id: id(),
  name: text('name').notNull(),
  address: text('address'),
  city: text('city'),
  active: boolean('active').notNull().default(true),
});

export const programs = pgTable('programs', {
  id: id(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  tagline: text('tagline').notNull().default(''),
  description: text('description').notNull().default(''),
  durationMin: integer('duration_min').notNull().default(60),
  durationLabel: text('duration_label').notNull(),
  intensity: text('intensity').notNull().default('Medium'),
  priceCents: integer('price_cents').notNull(),
  badge: text('badge'),
  features: text('features').array().notNull().default([]),
  level: levelEnum('level').notNull().default('ALL'),
  capacity: integer('capacity').notNull().default(1),
  color: text('color').notNull().default('#073743'),
  active: boolean('active').notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const packages = pgTable('packages', {
  id: id(),
  name: text('name').notNull(),
  description: text('description'),
  sessions: integer('sessions').notNull(),
  priceCents: integer('price_cents').notNull(),
  validityDays: integer('validity_days').notNull().default(90),
  active: boolean('active').notNull().default(true),
  programId: text('program_id').notNull().references(() => programs.id),
});

export const slots = pgTable(
  'slots',
  {
    id: id(),
    startsAt: ts('starts_at').notNull(),
    endsAt: ts('ends_at').notNull(),
    capacity: integer('capacity').notNull(),
    notes: text('notes'),
    cancelled: boolean('cancelled').notNull().default(false),
    programId: text('program_id').notNull().references(() => programs.id),
    locationId: text('location_id').references(() => locations.id),
    coachId: text('coach_id').references(() => users.id),
  },
  (t) => [index('slots_starts_idx').on(t.startsAt)],
);

export const orders = pgTable('orders', {
  id: id(),
  kind: orderKindEnum('kind').notNull(),
  status: orderStatusEnum('status').notNull().default('PENDING'),
  provider: providerEnum('provider').notNull(),
  amountCents: integer('amount_cents').notNull(),
  currency: text('currency').notNull().default('usd'),
  description: text('description').notNull(),
  providerRef: text('provider_ref'), // Checkout Session Stripe / commande PayPal
  providerTxn: text('provider_txn'), // PaymentIntent Stripe / capture PayPal (remboursements)
  createdAt: ts('created_at').notNull().defaultNow(),
  paidAt: ts('paid_at'),
  refundedAt: ts('refunded_at'),
  userId: text('user_id').notNull().references(() => users.id),
  slotId: text('slot_id').references(() => slots.id),
  packageId: text('package_id').references(() => packages.id),
});

export const credits = pgTable('credits', {
  id: id(),
  total: integer('total').notNull(),
  remaining: integer('remaining').notNull(),
  expiresAt: ts('expires_at'),
  reason: text('reason'),
  createdAt: ts('created_at').notNull().defaultNow(),
  userId: text('user_id').notNull().references(() => users.id),
  programId: text('program_id').notNull().references(() => programs.id),
  packageId: text('package_id').references(() => packages.id),
  orderId: text('order_id').unique().references(() => orders.id),
});

export const bookings = pgTable(
  'bookings',
  {
    id: id(),
    status: bookingStatusEnum('status').notNull().default('PENDING'),
    createdAt: ts('created_at').notNull().defaultNow(),
    userId: text('user_id').notNull().references(() => users.id),
    slotId: text('slot_id').notNull().references(() => slots.id),
    orderId: text('order_id').unique().references(() => orders.id),
    creditId: text('credit_id').references(() => credits.id),
  },
  (t) => [index('bookings_slot_status_idx').on(t.slotId, t.status)],
);

export const contactMessages = pgTable('contact_messages', {
  id: id(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone'),
  level: text('level'),
  program: text('program'),
  message: text('message').notNull(),
  read: boolean('read').notNull().default(false),
  createdAt: ts('created_at').notNull().defaultNow(),
});

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

/* ---------- Relations (pour db.query.*.findMany({ with })) ---------- */
export const usersRel = relations(users, ({ many }) => ({
  bookings: many(bookings),
  orders: many(orders),
  credits: many(credits),
}));
export const programsRel = relations(programs, ({ many }) => ({ slots: many(slots), packages: many(packages), credits: many(credits) }));
export const packagesRel = relations(packages, ({ one }) => ({ program: one(programs, { fields: [packages.programId], references: [programs.id] }) }));
export const locationsRel = relations(locations, ({ many }) => ({ slots: many(slots) }));
export const slotsRel = relations(slots, ({ one, many }) => ({
  program: one(programs, { fields: [slots.programId], references: [programs.id] }),
  location: one(locations, { fields: [slots.locationId], references: [locations.id] }),
  coach: one(users, { fields: [slots.coachId], references: [users.id] }),
  bookings: many(bookings),
}));
export const ordersRel = relations(orders, ({ one }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  slot: one(slots, { fields: [orders.slotId], references: [slots.id] }),
  package: one(packages, { fields: [orders.packageId], references: [packages.id] }),
  booking: one(bookings, { fields: [orders.id], references: [bookings.orderId] }),
  credit: one(credits, { fields: [orders.id], references: [credits.orderId] }),
}));
export const creditsRel = relations(credits, ({ one }) => ({
  user: one(users, { fields: [credits.userId], references: [users.id] }),
  program: one(programs, { fields: [credits.programId], references: [programs.id] }),
  package: one(packages, { fields: [credits.packageId], references: [packages.id] }),
}));
export const bookingsRel = relations(bookings, ({ one }) => ({
  user: one(users, { fields: [bookings.userId], references: [users.id] }),
  slot: one(slots, { fields: [bookings.slotId], references: [slots.id] }),
  order: one(orders, { fields: [bookings.orderId], references: [orders.id] }),
  credit: one(credits, { fields: [bookings.creditId], references: [credits.id] }),
}));

export type User = typeof users.$inferSelect;
export type Order = typeof orders.$inferSelect;
