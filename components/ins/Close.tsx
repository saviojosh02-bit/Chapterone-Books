'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { call } from './api';

export function CloseMonth({ label, monthName }: { label?: string; monthName: string }) {
  const r = useRouter(); const [m, setM] = useState('');
  return <><button type="button" onClick={async () => {
    if (!confirm(`Close ${monthName}? This freezes this month's figures into the register and starts the next month with all ticks cleared.`)) return;
    const res = await call('/api/insights/close', 'POST'); if (!res.ok) setM(res.error ?? 'Failed'); else { r.push('/insights/revenue/register'); r.refresh(); }
  }}>{label ?? 'Close month'}</button>{m && <small style={{ color: '#fff' }}> {m}</small>}</>;
}

export function MonthSelect({ months, value, base, label }: { months: { v: string; l: string }[]; value: string; base: string; label: string }) {
  const r = useRouter();
  return <label className="ix-pill" style={{ display: 'inline-flex', gap: 6 }}>{label}<select value={value} style={{ border: 0, background: 'none', font: 'inherit', color: 'inherit' }} onChange={(e) => r.push(`${base}?m=${e.target.value}`)}>{months.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select></label>;
}
