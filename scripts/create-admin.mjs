// Usage: DATABASE_URL=... node scripts/create-admin.mjs you@chapterone.in "Your Name" 'strong-password'
import postgres from 'postgres';
import bcrypt from 'bcryptjs';
const [email, name, password] = process.argv.slice(2);
if (!email || !password || password.length < 10) {
  console.error('Usage: node scripts/create-admin.mjs <email> <name> <password (10+ chars)>');
  process.exit(1);
}
import { dbConfig } from '../lib/dbUrl.mjs';
const cfg = dbConfig(false);
const sql = postgres(cfg.url, { ssl: cfg.ssl, max: 1, prepare: false });
const hash = await bcrypt.hash(password, 12);
await sql`INSERT INTO users (email, name, password_hash, role) VALUES (${email.toLowerCase().trim()}, ${name || ''}, ${hash}, 'admin')
          ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = 'admin', active = true`;
console.log('Admin ready:', email);
await sql.end();
