// Applies db/schema.sql (idempotent). Runs automatically before `next build`.
import postgres from 'postgres';
import { readFileSync } from 'node:fs';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
if (!url) {
  console.warn('[migrate] DATABASE_URL not set — skipping schema migration.');
  process.exit(0);
}
const sql = postgres(url, { max: 1, onnotice: () => {}, prepare: false });
try {
  await sql.unsafe(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  console.log('[migrate] schema up to date');
} finally {
  await sql.end();
}
