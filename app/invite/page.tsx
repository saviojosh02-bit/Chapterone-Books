import { sql } from '@/lib/db';
import { hashToken } from '@/lib/auth';
import SetPasswordForm from '@/components/SetPasswordForm';
import AuthShell from '@/components/AuthShell';
export const dynamic = 'force-dynamic';
export default async function Invite({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams;
  const [inv] = token ? await sql`SELECT email FROM invites WHERE token_hash=${hashToken(token)} AND used_at IS NULL AND expires_at > now()` : [];
  if (!inv) return <AuthShell><div style={{ maxWidth: 360 }}><h1>Invite expired</h1><p className="muted">This invite link is invalid or has expired. Ask an admin to send a new one.</p><a href="/login">Back to sign in</a></div></AuthShell>;
  return <SetPasswordForm title="Join Chapterone Books" eyebrow="Invitation" endpoint="/api/auth/accept-invite" token={token} askName email={inv.email} />;
}
