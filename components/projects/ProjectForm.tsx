'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function ProjectForm() {
  const r = useRouter(); const [name, setName] = useState(''), [msg, setMsg] = useState('');
  async function go() {
    if (!name.trim()) return; setMsg('');
    const res = await fetch('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
    if (!res.ok) { setMsg((await res.json().catch(() => ({}))).error ?? 'Could not add'); return; } setName(''); r.refresh();
  }
  return <div className="ppl-filters"><input placeholder="New project name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} /><button className="btn sm" onClick={go}>Add project</button>{msg && <span className="small" style={{ color: 'var(--bad)' }}>{msg}</span>}</div>;
}
