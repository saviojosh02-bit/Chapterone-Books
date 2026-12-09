import postgres from 'postgres';

declare global {
  // eslint-disable-next-line no-var
  var __sql: ReturnType<typeof postgres> | undefined;
}

function make() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('DATABASE_URL is not set');
  return postgres(url, {
    max: process.env.VERCEL ? 3 : 10,
    idle_timeout: 20,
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
