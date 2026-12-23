'use client';
import { useEffect, useState } from 'react';
import { cellValue, downloadXlsx, stamp, type Sheet } from './exportXlsx';

/** One-click Excel export of every table on the page (one sheet each). Tables with data-noexport have their own export. */
export default function ExportPage({ title }: { title: string }) {
  const [n, setN] = useState(0);
  const tables = () => [...document.querySelectorAll<HTMLTableElement>('.ins table')].filter((t) => !t.closest('[data-noexport]') && t.tBodies[0]?.rows.length && t.tHead);
  useEffect(() => { const t = setTimeout(() => setN(tables().length), 300); return () => clearTimeout(t); }, []);
  if (!n) return null;
  function go() {
    const sheets: Sheet[] = tables().map((t, i) => {
      const card = t.closest('.uk-card, .card, .section'); const h = card?.querySelector('h2')?.textContent?.trim();
      const header = [...t.tHead!.rows[t.tHead!.rows.length - 1].cells].map((c) => (c.textContent ?? '').replace(/ⓘ/g, '').trim());
      const rows = [...t.tBodies[0].rows].filter((r) => r.cells.length === header.length).map((r) => [...r.cells].map((c) => cellValue(c.textContent ?? '')));
      return { name: h || `Table ${i + 1}`, header, rows };
    }).filter((s) => s.rows.length);
    downloadXlsx(`${title} ${stamp()}`, sheets);
  }
  return <button type="button" className="ix-pill ix-exp" onClick={go}>⬇ Export to Excel</button>;
}
