import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { eq } from 'drizzle-orm';
import { db, users, type Role, type User } from './db/index.js';
import { env } from './env.js';
import { HttpError } from './util.js';

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export const signToken = (u: Pick<User, 'id' | 'role'>) =>
  jwt.sign({ sub: u.id, role: u.role }, env.jwtSecret, { expiresIn: '7d' });

export const publicUser = <T extends Partial<User>>(u: T) => {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, notes, ...rest } = u;
  return rest;
};

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Please sign in');
  let payload: { sub: string };
  try {
    payload = jwt.verify(token, env.jwtSecret) as { sub: string };
  } catch {
    throw new HttpError(401, 'Session expired, please sign in again');
  }
  // Rôle relu en base : un changement de rôle ou une désactivation prend effet immédiatement
  const user = await db.query.users.findFirst({ where: eq(users.id, payload.sub), columns: { id: true, role: true, active: true } });
  if (!user || !user.active) throw new HttpError(401, 'Account not found or disabled');
  req.user = { id: user.id, role: user.role };
  next();
}

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) throw new HttpError(403, 'Access denied');
    next();
  };
