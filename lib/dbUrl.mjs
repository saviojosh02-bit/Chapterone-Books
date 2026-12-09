// Normalises Postgres URLs from Vercel integrations (Neon, Supabase).
// postgres.js forwards unknown query params (e.g. Supabase's `supa=...`) to the server, which rejects them,
// so we drop all params and set SSL explicitly for non-local hosts.
export function dbConfig(pooled = true) {
  const raw = pooled
    ? (process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING)
    : (process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL || process.env.POSTGRES_URL);
  if (!raw) return null;
  const u = new URL(raw);
  const local = ['localhost', '127.0.0.1', '::1'].includes(u.hostname);
  u.search = '';
  return { url: u.toString(), ssl: local ? false : 'require' };
}
