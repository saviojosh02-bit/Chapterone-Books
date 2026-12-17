import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { refData } from '@/lib/metrics';
import SettingsClient from './SettingsClient';
import ClearData from './ClearData';
import UsersPanel from '@/components/UsersPanel';

export default async function Settings() {
  const me = await requireUser();
  const ref = await refData();
  const users = await sql`SELECT id, email, name, role, active FROM users ORDER BY active DESC, name, email`;
  const invites = await sql`SELECT DISTINCT ON (email) email, role, expires_at FROM invites WHERE used_at IS NULL AND expires_at > now() AND email NOT IN (SELECT email FROM users WHERE active) ORDER BY email, created_at DESC`;
  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Settings</div><h1>Workspace</h1><p>Bank accounts, cards and the lists used for mapping.</p></div></div>
      {me.role === 'admin' && <UsersPanel users={users as never} invites={invites as never} me={me.id} />}
      <SettingsClient isAdmin={me.role === 'admin'} me={me.id} users={users as never} invites={invites as never}
        entities={ref.entities} bus={ref.bus} departments={ref.departments} categories={ref.categories}
        banks={ref.bankAccounts.map((a) => ({ id: a.id, name: a.name, inst: a.bank, last4: a.last4, entity_id: a.entity_id, active: a.active }))}
        cards={ref.cardAccounts.map((a) => ({ id: a.id, name: a.name, inst: a.issuer, last4: a.last4, entity_id: a.entity_id, active: a.active }))} />
      {me.role === 'admin' && <ClearData />}
    </>
  );
}
