'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from './useApi';
import InviteForm from './InviteForm';

type U = { id: number; email: string; name: string; role: string; active: boolean };
type Inv = { email: string; role: string; expires_at: string };

/** Settings → Users: who has access, their access level, pending invitations. Admin only. */
export default function UsersPanel({ users, invites, me }: { users: U[]; invites: Inv[]; me: number }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ t: 'ok' | 'err'; m: string; link?: string } | null>(null);
  async function act(body: Record<string, unknown>, ok: string) {
    setMsg(null);
    try { const r = await api<{ link?: string }>('/api/settings/users', body); setMsg({ t: 'ok', m: ok, link: r.link }); router.refresh(); }
    catch (e) { setMsg({ t: 'err', m: (e as Error).message }); }
  }
  return (
    <div className="card" id="users" style={{ marginBottom: 16 }}>
      <h2 style={{ marginBottom: 4 }}>Users and access</h2>
      <p className="muted small" style={{ marginTop: 0 }}>Admins can change anything. View only accounts can see every page but cannot change anything. Accounts are created here or from the workspace page.</p>
      {msg && <div className={`notice ${msg.t}`}>{msg.m}{msg.link && <div style={{ marginTop: 6 }}><code style={{ wordBreak: 'break-all' }}>{msg.link}</code> <button className="btn ghost sm" onClick={() => navigator.clipboard.writeText(msg.link!)}>Copy</button></div>}</div>}
      <table className="small">
        <thead><tr><th>Name</th><th>Email</th><th>Access</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.name || '-'}{u.id === me && <span className="pill" style={{ marginLeft: 6 }}>You</span>}</td>
              <td>{u.email}</td>
              <td>
                <select value={u.role} disabled={u.id === me} onChange={(e) => act({ action: 'role', id: u.id, role: e.target.value }, 'Access updated.')}>
                  <option value="admin">Admin</option><option value="member">View only</option>
                </select>
              </td>
              <td><span className={`pill ${u.active ? 'ok' : 'warn'}`}>{u.active ? 'Active' : 'Switched off'}</span></td>
              <td style={{ whiteSpace: 'nowrap' }}>
                <button className="btn ghost sm" onClick={() => act({ action: 'reset', id: u.id }, 'Password reset link created. Send it to them; it works once and expires in 24 hours.')}>Reset link</button>{' '}
                {u.id !== me && <button className="btn danger sm" onClick={() => act({ action: 'toggle', id: u.id }, u.active ? 'Access switched off.' : 'Access switched on.')}>{u.active ? 'Switch off' : 'Switch on'}</button>}
              </td>
            </tr>
          ))}
          {invites.map((i) => (
            <tr key={i.email}>
              <td>-</td><td>{i.email}</td><td>{i.role === 'admin' ? 'Admin' : 'View only'}</td>
              <td><span className="pill warn">Invited, not signed in yet</span></td>
              <td><button className="btn danger sm" onClick={() => act({ action: 'revoke_invite', email: i.email }, 'Invitation cancelled.')}>Cancel invite</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3 style={{ margin: '18px 0 8px' }}>Create an account</h3>
      <InviteForm onDone={() => router.refresh()} />
    </div>
  );
}
