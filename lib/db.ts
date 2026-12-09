import postgres from 'postgres';

declare global {
  // eslint-disable-next-line no-var
  var __sql: ReturnType<typeof postgres> | undefined;
}

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- shared with the migration script
import { dbConfig } from './dbUrl.mjs';

function make() {
  const cfg = dbConfig(true) as { url: string; ssl: false | 'require' } | null;
  if (!cfg) throw new Error('DATABASE_URL is not set');
  const url = new URL(cfg.url);
  const supabasePooler = url.hostname.endsWith('.pooler.supabase.com');
  // Supavisor transaction mode can drop replies when Postgres.js pipelines queries.
  // Session mode uses the same credentials and supports concurrent queries.
  if (supabasePooler && url.port === '6543') url.port = '5432';

  return postgres(url.toString(), {
    ssl: cfg.ssl,
    max: supabasePooler ? 2 : process.env.VERCEL ? 6 : 10,
    idle_timeout: supabasePooler ? 5 : 20,
    prepare: false, // compatible with pooled (pgbouncer) connections
    onnotice: () => {},
    types: {
      // numeric -> JS number (amounts are rupees with 2 decimals, well within float precision)
      numeric: { to: 1700, from: [1700], serialize: (x: number) => String(x), parse: (x: string) => Number(x) },
      // date -> 'YYYY-MM-DD' string, no timezone shifts
      date: { to: 1082, from: [1082], serialize: (x: string) => x, parse: (x: string) => x },
    },
  });
}

type Sql = ReturnType<typeof postgres>;
function get(): Sql { return globalThis.__sql ?? (globalThis.__sql = make()); }

// Lazy proxy so importing this module never needs DATABASE_URL (e.g. during `next build`).
export const sql: Sql = new Proxy(function () {} as unknown as Sql, {
  apply: (_t, _this, args) => (get() as unknown as (...a: unknown[]) => unknown)(...args),
  get: (_t, prop) => { const v = (get() as unknown as Record<string | symbol, unknown>)[prop]; return typeof v === 'function' ? (v as Function).bind(get()) : v; },
}) as Sql;
