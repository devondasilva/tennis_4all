import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const parse = <T extends ZodTypeAny>(schema: T, data: unknown): z.infer<T> => schema.parse(data);

/** Renvoie la valeur ou lève une 404. */
export function found<T>(v: T | undefined | null, what = 'Élément'): T {
  if (v === undefined || v === null) throw new HttpError(404, `${what} introuvable`);
  return v;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    return res.status(400).json({ error: 'Données invalides', details: err.flatten().fieldErrors });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  const e = err as { code?: string; cause?: { code?: string } };
  const code = e?.code ?? e?.cause?.code;
  if (code === '23505') return res.status(409).json({ error: 'Cet élément existe déjà' });
  if (code === '23503') return res.status(400).json({ error: 'Élément lié introuvable ou encore utilisé' });
  if (code === '22P02') return res.status(400).json({ error: 'Identifiant invalide' });
  console.error(err);
  res.status(500).json({ error: 'Erreur serveur' });
}

/** Date lisible pour les descriptions de commandes (fuseau du club). */
export const fmtDate = (d: Date) =>
  d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: clubTz() });

/** Fuseau du club (TZ est réservé sur Vercel, d'où TZ_DISPLAY). */
export const clubTz = () => process.env.TZ_DISPLAY ?? process.env.TZ ?? 'America/New_York';

/** Date UTC correspondant à une heure locale du club (ex. 7 h à New York). */
export function clubDate(y: number, m: number, d: number, h = 0, min = 0) {
  const guess = Date.UTC(y, m, d, h, min);
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: clubTz(), hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(new Date(guess)).reduce<Record<string, number>>((a, p) => (p.type !== 'literal' ? { ...a, [p.type]: Number(p.value) } : a), {});
  const asLocal = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return new Date(guess - (asLocal - guess));
}
