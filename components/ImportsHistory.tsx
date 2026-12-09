'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { api } from './useApi';

type Imp = { id: number; filename: string; account: string; rows_imported: number; rows_skipped: number; rows_duplicate: number; created_at: string; by: string | null };
export default function ImportsHistory({ imports, isAdmin }: { imports: Imp[]; isAdmin: boolean }) {
  const router = useRouter(); const [err, setErr] = useState('');
  async function del(id: number) {
    if (!confirm('Delete this import and all of its transactions? This cannot be undone.')) return;
    try { await api(`/api/imports/${id}`, undefined, 'DELETE'); router.refresh(); } catch (e) { setErr((e as Error).message); }
  }
  if (!imports.length) return <div className="empty">No statements imported yet.</div>;
  return (<>
    {err && <div className="notice err">{err}</div>}
    <table className="small"><thead><tr><th>When</th><th>File</th><th>Account</th><th className="num">Imported</th><th className="num">Duplicates skipped</th><th className="num">Rows skipped</th><th>By</th>{isAdmin && <th></th>}</tr></thead>
      <tbody>{imports.map((i) => (
        <tr key={i.id}><td className="nowrap">{new Date(i.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</td>
          <td>{i.filename}</td><td>{i.account}</td><td className="num">{i.rows_imported}</td><td className="num">{i.rows_duplicate}</td><td className="num">{i.rows_skipped}</td><td>{i.by ?? ''}</td>
          {isAdmin && <td><button className="btn danger sm" onClick={() => del(i.id)}>Delete</button></td>}</tr>
      ))}</tbody></table>
  </>);
}
