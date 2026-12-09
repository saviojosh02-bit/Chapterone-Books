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
  await sql.unsafe(readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  console.log('[migrate] schema up to date');
} finally {
  await sql.end();
}
