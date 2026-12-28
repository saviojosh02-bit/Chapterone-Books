import { sql } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { refData } from '@/lib/metrics';
import SettingsClient from './SettingsClient';
import ClearData from './ClearData';
import AccessPanel, { type AccessRow } from '@/components/AccessPanel';

export default async function Settings() {
  const me = await requireUser();
  const ref = await refData();
  const access = me.role === 'admin' ? await sql`SELECT email, name, is_admin, perms, active, last_login_at FROM access_list ORDER BY active DESC, is_admin DESC, name, email` : [];
  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Settings</div><h1>Workspace</h1><p>Bank accounts, cards and the lists used for mapping.</p></div></div>
      {me.role === 'admin' && <AccessPanel rows={access as unknown as AccessRow[]} me={me.email} />}
      <SettingsClient isAdmin={me.role === 'admin'}
        entities={ref.entities} bus={ref.bus} departments={ref.departments} categories={ref.categories}
        banks={ref.bankAccounts.map((a) => ({ id: a.id, name: a.name, inst: a.bank, last4: a.last4, entity_id: a.entity_id, active: a.active }))}
        cards={ref.cardAccounts.map((a) => ({ id: a.id, name: a.name, inst: a.issuer, last4: a.last4, entity_id: a.entity_id, active: a.active }))} />
      {me.role === 'admin' && <ClearData />}
    </>
  );
}
