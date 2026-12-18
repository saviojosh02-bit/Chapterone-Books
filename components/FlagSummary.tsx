'use client';
import Link from 'next/link';
import { useState } from 'react';

export type FlagItem = { key: string; label: string; title: string; detail: string; red: boolean; href?: string; linkText?: string };

/** One compact banner for any number of pending months; "View all" opens the full list. */
export default function FlagSummary({ items, noun }: { items: FlagItem[]; noun: string }) {
  const [open, setOpen] = useState(false);
  const red = items.filter((i) => i.red).length;
  const worst = red > 0;
  const labels = [...new Set(items.map((i) => i.label))];
  const head = labels.slice(0, 3).join(', ') + (labels.length > 3 ? ` +${labels.length - 3} more` : '');
  return (
    <div className="rzfl">
      <div className={`fl ${worst ? 'red' : 'blue'}`}><i>!</i>
        <div style={{ flex: 1 }}>{worst && <em className="imp">IMPORTANT · OVERDUE</em>}
          <b>{labels.length} month{labels.length > 1 ? 's' : ''} pending · {noun}</b>
          <span>{head}{red > 0 && red < items.length ? `. ${red} overdue, ${items.length - red} due soon.` : worst ? ', all overdue.' : '.'}</span></div>
        <button type="button" className="flbtn" onClick={() => setOpen(true)}>View all ({items.length})</button>
      </div>
      {open && (
        <div className="ri-mo" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="ri-md wide">
            <h2>Pending updates ({items.length})</h2>
            <div className="table-wrap"><table><thead><tr><th>Month</th><th>Pending</th><th>Detail</th><th>Status</th></tr></thead><tbody>
              {items.map((i) => <tr key={i.key}><td style={{ whiteSpace: 'nowrap' }}>{i.label}</td><td>{i.title}</td>
                <td>{i.detail}{i.href && <> <Link href={i.href}>{i.linkText}</Link></>}</td>
                <td><span className={`rzc ${i.red ? 'late-chip' : 'w'}`}>{i.red ? 'Overdue' : 'Due soon'}</span></td></tr>)}
            </tbody></table></div>
            <div className="ri-mf"><span /><button type="button" className="btn" onClick={() => setOpen(false)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
