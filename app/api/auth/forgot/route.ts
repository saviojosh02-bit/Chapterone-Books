import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { appUrl, audit, handler, hashToken, newToken } from '@/lib/auth';
import { sendEmail } from '@/lib/email';

export const POST = handler(async (req) => {
  const { email } = await req.json();
  const e = String(email || '').toLowerCase().trim();
  const [u] = await sql`SELECT id FROM users WHERE email = ${e} AND active`;
  if (u) {
    const [{ recent }] = await sql`SELECT count(*)::int AS recent FROM password_resets WHERE user_id=${u.id} AND expires_at > now() + interval '50 minutes'`;
    if (recent < 3) {
      const token = newToken();
      await sql`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (${hashToken(token)}, ${u.id}, now() + interval '1 hour')`;
      const link = `${appUrl(req)}/reset?token=${token}`;
      await sendEmail(e, 'Reset your Chapterone Books password',
        `Use this link within one hour to choose a new password:\n\n${link}\n\nIf you didn't ask for this, ignore this email.`);
      await audit(u.id, 'password_reset_requested', {});
    }
  }
  return NextResponse.json({ ok: true }); // same answer either way
});
