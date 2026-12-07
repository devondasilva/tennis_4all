import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { eq } from 'drizzle-orm';
import { db, users } from '../db/index.js';
import { publicUser, requireAuth, signToken } from '../auth.js';
import { HttpError, found, parse } from '../util.js';

export const authRouter = Router();
const limiter = rateLimit({ windowMs: 15 * 60_000, limit: 30 });

const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8, 'At least 8 characters').max(200),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().max(40).optional(),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
});

authRouter.post('/register', limiter, async (req, res) => {
  const { password, ...data } = parse(registerSchema, req.body);
  if (await db.query.users.findFirst({ where: eq(users.email, data.email) })) {
    throw new HttpError(409, 'An account already exists with this email');
  }
  const [user] = await db.insert(users).values({ ...data, passwordHash: await bcrypt.hash(password, 10) }).returning();
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

authRouter.post('/login', limiter, async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

authRouter.get('/me', requireAuth, async (req, res) => {
  res.json(publicUser(found(await db.query.users.findFirst({ where: eq(users.id, req.user!.id) }), 'Account')));
});

const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  level: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
});

authRouter.patch('/me', requireAuth, async (req, res) => {
  const [user] = await db.update(users).set(parse(profileSchema, req.body)).where(eq(users.id, req.user!.id)).returning();
  res.json(publicUser(user));
});

const pwdSchema = z.object({ current: z.string().min(1), next: z.string().min(8).max(200) });

authRouter.post('/me/password', requireAuth, async (req, res) => {
  const { current, next } = parse(pwdSchema, req.body);
  const user = found(await db.query.users.findFirst({ where: eq(users.id, req.user!.id) }), 'Account');
  if (!(await bcrypt.compare(current, user.passwordHash))) throw new HttpError(400, 'Current password is incorrect');
  await db.update(users).set({ passwordHash: await bcrypt.hash(next, 10) }).where(eq(users.id, user.id));
  res.json({ ok: true });
});
