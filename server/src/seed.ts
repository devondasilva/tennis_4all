/* Données de départ : admin, programmes, packs, lieux, réglages et un planning d'exemple. */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { count, eq } from 'drizzle-orm';
import { db, locations, packages, pool, programs, settings, slots, users } from './db/index.js';
import { clubDate, clubTz } from './util.js';

type Level = 'ALL' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
const seedPrograms = [
  {
    slug: 'private-coaching', title: 'Private Coaching', tagline: 'One-on-One Custom Mastery',
    description: 'Accelerate your technique, positioning, and tactical awareness with drills engineered specifically for your game profile.',
    durationMin: 60, durationLabel: '60 / 90 Mins', intensity: 'Custom', priceCents: 9000, badge: 'Most Popular',
    features: ['Biomechanical video reviews', 'Custom tactical blueprint', 'Match-play simulations'],
    level: 'ALL' as Level, capacity: 1, color: '#073743', sortOrder: 1,
  },
  {
    slug: 'group-clinics', title: 'Group Clinics', tagline: 'High-Energy Tactical Squads',
    description: 'Drill with players of your exact skill level. Master patterns of play, doubles communication, and competitive live-ball scenarios.',
    durationMin: 120, durationLabel: '2 Hours', intensity: 'High', priceCents: 3500, badge: null,
    features: ['Live-ball situational drills', 'Point-play analysis', 'Dynamic footwork blocks'],
    level: 'BEGINNER' as Level, capacity: 8, color: '#f7921e', sortOrder: 2,
  },
  {
    slug: 'cardio-tennis', title: 'Cardio Tennis', tagline: 'Heart-Pumping Court Fitness',
    description: 'The ultimate high-energy workout merging non-stop tennis drills with high-intensity cardiovascular music and training.',
    durationMin: 60, durationLabel: '60 Mins', intensity: 'Very High', priceCents: 2500, badge: 'Fitness',
    features: ['Heart-rate tracking dynamic', 'Calorie-burning structures', 'All skill levels welcome'],
    level: 'ALL' as Level, capacity: 10, color: '#0e7c66', sortOrder: 3,
  },
  {
    slug: 'elite-dynamic-camp', title: 'Elite Dynamic Camp', tagline: 'Weekend Tournament Prep',
    description: 'Designed exclusively for competitive and tournament players looking to refine structural strategy and mental grit under pressure.',
    durationMin: 360, durationLabel: 'Full Weekend', intensity: 'Elite', priceCents: 29900, badge: 'Tournament',
    features: ['Match play video tracking', 'Mental toughness seminars', 'Serve & Return optimization'],
    level: 'ADVANCED' as Level, capacity: 12, color: '#0b1315', sortOrder: 4,
  },
];

const isEmpty = async (t: typeof packages | typeof locations | typeof slots) => (await db.select({ n: count() }).from(t))[0].n === 0;

const email = (process.env.ADMIN_EMAIL ?? 'admin@tennis4all.com').toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';
await db.insert(users)
  .values({ email, firstName: 'Head', lastName: 'Coach', role: 'ADMIN', passwordHash: await bcrypt.hash(password, 10) })
  .onConflictDoNothing();
const admin = (await db.query.users.findFirst({ where: eq(users.email, email) }))!;

await db.insert(programs).values(seedPrograms).onConflictDoNothing();
const ids = Object.fromEntries((await db.select().from(programs)).map((p) => [p.slug, p.id]));

if (await isEmpty(packages)) {
  await db.insert(packages).values([
    { name: 'Introductory Package', description: '3 private sessions to build your foundations', sessions: 3, priceCents: 24900, validityDays: 60, programId: ids['private-coaching'] },
    { name: 'Private 10-Pack', description: 'Best value for steady progress', sessions: 10, priceCents: 80000, validityDays: 180, programId: ids['private-coaching'] },
    { name: 'Clinic 8-Pass', description: '8 group clinics, any level', sessions: 8, priceCents: 24000, validityDays: 120, programId: ids['group-clinics'] },
    { name: 'Cardio 10-Pass', description: '10 cardio tennis classes', sessions: 10, priceCents: 20000, validityDays: 120, programId: ids['cardio-tennis'] },
  ]);
}

if (await isEmpty(locations)) {
  await db.insert(locations).values([
    { name: 'Key Biscayne Park Courts', city: 'Miami, FL' },
    { name: 'Fort Lauderdale Beach Complex', city: 'Fort Lauderdale, FL' },
    { name: 'Palm Beach Premium Athletics', city: 'Palm Beach, FL' },
  ]);
}

const defaults: Record<string, string> = {
  siteName: 'Tennis 4 All',
  email: 'hello@tennis4all.com',
  phone: '+1 (954) 928-6420',
  hours: 'Mon - Sun: 6:00 AM — 9:00 PM (Including Floodlight Sessions)',
  heroTitle: 'BUILD CHAMPIONS.',
  heroSubtitle: 'High-performance coaching for every age and level. Book a court session in seconds and pay the way you like.',
  yearsCoaching: '12+',
  playersCoached: '850+',
  instagram: '',
  announcement: '',
};
await db.insert(settings).values(Object.entries(defaults).map(([key, value]) => ({ key, value }))).onConflictDoNothing();

// Planning d'exemple sur 3 semaines (heure locale du serveur — mets TZ=America/New_York)
if (process.env.SEED_DEMO_SLOTS === 'true' && (await isEmpty(slots))) {
  const [loc] = await db.select().from(locations).limit(1);
  const plan = [
    { slug: 'private-coaching', days: [1, 2, 3, 4, 5, 6], hours: [7, 9, 16, 18] },
    { slug: 'group-clinics', days: [2, 4, 6], hours: [10] },
    { slug: 'cardio-tennis', days: [1, 3, 5], hours: [19] },
    { slug: 'elite-dynamic-camp', days: [6], hours: [8] },
  ];
  // Jour courant dans le fuseau du club
  const [cy, cm, cd] = new Intl.DateTimeFormat('en-CA', { timeZone: clubTz() }).format(new Date()).split('-').map(Number);
  const rows = [];
  for (let d = 1; d <= 21; d++) {
    const noon = clubDate(cy, cm - 1, cd + d, 12);
    const weekday = new Date(noon).getUTCDay();
    for (const p of plan) {
      if (!p.days.includes(weekday)) continue;
      const prog = seedPrograms.find((x) => x.slug === p.slug)!;
      for (const h of p.hours) {
        const start = clubDate(cy, cm - 1, cd + d, h);
        rows.push({ programId: ids[p.slug], locationId: loc?.id, coachId: admin.id, capacity: prog.capacity, startsAt: start, endsAt: new Date(start.getTime() + prog.durationMin * 60_000) });
      }
    }
  }
  await db.insert(slots).values(rows);
}
console.log(`Seed OK — admin : ${email}`);
await pool.end();
