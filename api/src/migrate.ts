import 'dotenv/config';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './db/index.js';

await migrate(db, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
console.log('Migrations appliquées');
await pool.end();
