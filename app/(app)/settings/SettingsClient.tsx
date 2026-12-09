'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/components/useApi';

type Item = { id: number; name: string; active?: boolean };
type Acct = { id: number; name: string; inst: string; last4: string; entity_id: number; active: boolean };
type U = { id: number; email: string; name: string; role: string; active: boolean };
type Inv = { email: string; role: string; expires_at: string };

export default function SettingsClient({ isAdmin, me, users, invites, entities, bus, departments, categories, banks, cards }:
  { isAdmin: boolean; me: number; users: U[]; invites: Inv[]; entities: Item[]; bus: Item[]; departments: Item[]; categories: Item[]; banks: Acct[]; cards: Acct[] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string; link?: string } | null>(null);
  async function call(url: string, body: unknown, ok?: string) {
    setMsg(null);
    try { const r = await api<{ link?: string; emailed?: boolean }>(url, body); setMsg({ t: 'ok', m: ok ?? 'Saved.', link: r.link }); router.refresh(); return r; }
    catch (e) { setMsg({ t: 'err', m: (e as Error).message }); }
  }
  const ro = !isAdmin;
  return (
    <>
      {ro && <div className="notice">Only admins can change settings.</div>}
      {msg && <div className={`notice ${msg.t}`}>{msg.m}{msg.link && <div style={{ marginTop: 6 }}><code style={{ wordBreak: 'break-all' }}>{msg.link}</code> <button className="btn ghost sm" onClick={() => navigator.clipboard.writeText(msg.link!)}>Copy</button></div>}</div>}

      <div className="card">
        <div className="card-head"><h2>People</h2></div>
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th>{isAdmin && <th></th>}</tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}><td>{u.name}</td><td>{u.email}</td>
                <td>{isAdmin && u.id !== me ? <select value={u.role} onChange={(e) => call('/api/settings/users', { action: 'role', id: u.id, role: e.target.value })}><option value="member">Member</option><option value="admin">Admin</option></select> : u.role}</td>
                <td>{u.active ? <span className="pill ok">Active</span> : <span className="pill grey">Deactivated</span>}</td>
                {isAdmin && <td className="nowrap">
                  <button className="btn ghost sm" onClick={() => call('/api/settings/users', { action: 'reset', id: u.id }, 'Password reset link (valid 24 hours). Share it with them privately:')}>Reset link</button>{' '}
                  {u.id !== me && <button className="btn ghost sm" onClick={() => call('/api/settings/users', { action: 'toggle', id: u.id })}>{u.active ? 'Deactivate' : 'Reactivate'}</button>}
                </td>}
              </tr>
            ))}
            {invites.map((i) => (
              <tr key={i.email}><td className="muted">—</td><td>{i.email}</td><td>{i.role}</td><td><span className="pill sky">Invited</span></td>
                {isAdmin && <td><button className="btn ghost sm" onClick={() => call('/api/settings/users', { action: 'revoke_invite', email: i.email })}>Revoke</button></td>}</tr>
            ))}
          </tbody>
        </table>
        {isAdmin && (
          <form className="row mt" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const r = await call('/api/settings/users', { action: 'invite', email: f.get('email'), name: f.get('name'), role: f.get('role') }, 'Invite created.'); if (r) { setMsg({ t: 'ok', m: r.emailed ? 'Invite emailed. You can also share this link:' : 'Email isn’t set up yet, so share this invite link privately (valid 7 days):', link: r.link }); (e.target as HTMLFormElement).reset(); } }}>
            <div className="field"><label>Work email</label><input name="email" type="email" required /></div>
            <div className="field"><label>Name</label><input name="name" /></div>
            <div className="field"><label>Role</label><select name="role"><option value="member">Member</option><option value="admin">Admin</option></select></div>
            <button className="btn">Invite</button>
          </form>
        )}
      </div>

      <div className="grid g2 section">
        <Accounts title="Bank accounts" kind="bank" instLabel="Bank" rows={banks} entities={entities} ro={ro} call={call} />
        <Accounts title="Credit cards" kind="card" instLabel="Issuer" rows={cards} entities={entities} ro={ro} call={call} />
      </div>

      <div className="grid g2 section">
        <List title="Business units" list="bus" items={bus} ro={ro} call={call} />
        <List title="Departments" list="departments" items={departments} ro={ro} call={call} />
        <List title="Expense categories" list="categories" items={categories} ro={ro} call={call} />
        <List title="Entities" list="entities" items={entities} ro={ro} call={call} />
      </div>
    </>
  );
}

function List({ title, list, items, ro, call }: { title: string; list: string; items: Item[]; ro: boolean; call: (u: string, b: unknown, ok?: string) => Promise<unknown> }) {
  const [name, setName] = useState('');
  return (
    <div className="card">
      <h2 style={{ marginBottom: 10 }}>{title}</h2>
      <table className="small"><tbody>
        {items.map((i) => (
          <tr key={i.id}><td>{ro ? i.name : <input defaultValue={i.name} aria-label={`${title} ${i.name}`} onBlur={(e) => e.target.value.trim() !== i.name && call('/api/settings/lists', { list, action: 'rename', id: i.id, name: e.target.value })} style={{ width: '100%' }} />}</td>
            <td className="right">{i.active === undefined ? null : i.active ? <span className="pill ok">Active</span> : <span className="pill grey">Hidden</span>}{' '}
              {!ro && i.active !== undefined && <button className="btn ghost sm" onClick={() => call('/api/settings/lists', { list, action: 'toggle', id: i.id })}>{i.active ? 'Hide' : 'Show'}</button>}</td></tr>
        ))}
      </tbody></table>
      {!ro && <form className="row mt" onSubmit={(e) => { e.preventDefault(); call('/api/settings/lists', { list, action: 'add', name }, 'Added.'); setName(''); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={`New ${title.toLowerCase().replace(/s$/, '')}`} aria-label={`New ${title}`} /><button className="btn sm" disabled={!name.trim()}>Add</button></form>}
      <p className="muted small">Hidden items stay on past transactions but aren’t offered for new mapping.</p>
    </div>
  );
}

function Accounts({ title, kind, instLabel, rows, entities, ro, call }: { title: string; kind: 'bank' | 'card'; instLabel: string; rows: Acct[]; entities: Item[]; ro: boolean; call: (u: string, b: unknown, ok?: string) => Promise<unknown> }) {
  return (
    <div className="card">
      <h2 style={{ marginBottom: 10 }}>{title}</h2>
      <table className="small"><thead><tr><th>Name</th><th>{instLabel}</th><th>Last 4</th><th>Entity</th><th></th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={5} className="empty">None yet.</td></tr>}
          {rows.map((a) => <tr key={a.id}><td>{a.name}</td><td>{a.inst}</td><td>{a.last4 && `••${a.last4}`}</td><td>{entities.find((e) => e.id === a.entity_id)?.name}</td>
            <td>{!ro && <button className="btn ghost sm" onClick={() => call('/api/settings/accounts', { kind, id: a.id, name: a.name, institution: a.inst, last4: a.last4, entity_id: a.entity_id, active: !a.active })}>{a.active ? 'Archive' : 'Restore'}</button>}</td></tr>)}
        </tbody></table>
      {!ro && <form className="row mt" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); call('/api/settings/accounts', { kind, name: f.get('name'), institution: f.get('inst'), last4: f.get('last4'), entity_id: Number(f.get('entity')) }, 'Account added.'); e.currentTarget.reset(); }}>
        <div className="field"><label>Name</label><input name="name" required placeholder={kind === 'bank' ? 'e.g. LLP Current' : 'e.g. Corporate Card'} aria-label={`${title} name`} /></div>
        <div className="field"><label>{instLabel}</label><input name="inst" style={{ width: 110 }} aria-label={`${title} ${instLabel}`} /></div>
        <div className="field"><label>Last 4</label><input name="last4" maxLength={4} style={{ width: 70 }} aria-label={`${title} last 4`} /></div>
        <div className="field"><label>Entity</label><select name="entity" aria-label={`${title} entity`}>{entities.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
        <button className="btn sm">Add</button>
      </form>}
    </div>
  );
}
