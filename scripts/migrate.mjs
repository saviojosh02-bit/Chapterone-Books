// Applies db/schema.sql (idempotent). Runs automatically before `next build`.
import postgres from 'postgres';
import { readFileSync } from 'node:fs';

import { dbConfig } from '../lib/dbUrl.mjs';

const cfg = dbConfig(false); // direct (non-pooled) connection for DDL
if (!cfg) {
  console.warn('[migrate] No database URL set — skipping schema migration.');
  process.exit(0);
}
const sql = postgres(cfg.url, { ssl: cfg.ssl, max: 1, onnotice: () => {}, prepare: false, connect_timeout: 30 });
try {
  // Read-only: report sessions that look stuck (they can hold locks and make pages hang). Nothing is terminated here.
  const stuck = await sql`
    SELECT count(*)::int AS n FROM pg_stat_activity
    WHERE datname = current_database() AND pid <> pg_backend_pid() AND usename = current_user
      AND (state = 'idle in transaction' OR (wait_event_type = 'Lock' AND query_start < now() - interval '20 seconds'))`;
  console.log(`[migrate] sessions that look stuck: ${stuck[0].n}`);
  await sql`SET lock_timeout = '30s'`;
  await sql.unsafe(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  console.log('[migrate] schema up to date');
} finally {
  await sql.end();
}
