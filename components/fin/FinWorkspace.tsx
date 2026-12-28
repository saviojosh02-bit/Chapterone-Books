'use client';
import { useEffect, useRef, useState } from 'react';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore -- plain JS module (renders the workspace into a shadow root)
import { startFin } from './finApp.js';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { FIN_CSS } from './finCss.js';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { startWallet } from './walletApp.js';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import { WALLET_CSS } from './walletCss.js';

type Row = Record<string, unknown>;
type Raw = { bank: Row[]; maps: { bank_id: number; data: Row }[]; card: Row[]; pay: Row[]; lists?: { bus: string[]; depts: string[]; cats: string[] }; notes?: Record<string, string>; imports?: Row[]; meta?: Row[]; rz?: Row[] };

const SHELL = `<main id="main"></main><div class="scrim" id="scrim" hidden></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="dt" hidden>
  <div class="dh"><div><h2 id="dt"></h2><div class="small muted" id="ds"></div></div><button class="x" type="button" id="dx" aria-label="Close">×</button></div>
  <div class="db" id="dbody"></div><div class="df" id="dfoot"></div>
</aside><div class="toast" id="toast" hidden></div>`;

/** Turns API rows into the shapes the workspace uses (bank rows get 1-based local ids). */
function prepare(raw: Raw) {
  const local = new Map<number, number>();
  const BANK = raw.bank.map((b, i) => { local.set(b.id as number, i + 1); return { ...b, dbid: b.id, id: i + 1 }; });
  const L = (v: unknown) => (v == null ? null : local.get(v as number) ?? null);
  const MAPS: Record<number, Row> = {};
  for (const m of raw.maps) { const id = local.get(m.bank_id); if (id) MAPS[id] = m.data; }
  const CARD = raw.card.map((c) => ({ ...(c.data as Row), id: c.id, d: c.d, p: c.p, dr: c.dr, cr: c.cr, grp: c.grp, paid: L(c.paid) }));
  const PAY = raw.pay.map((p) => ({ ...(p.data as Row), id: p.id, fy: p.fy, m: p.m, sid: p.sid, name: p.name, bank: L(p.bank) }));
  return { BANK, MAPS, CARD, PAY, LISTS: raw.lists ?? null, NOTES: raw.notes ?? {}, IMPORTS: raw.imports ?? [], META: raw.meta ?? [], RZ: raw.rz ?? [] };
}

async function asJson(r: Response) {
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || `Request failed (${r.status})`);
  return j;
}

export default function FinWorkspace({ view, acct, openImport }: { view: 'banking' | 'expenses' | 'payroll' | 'wallet'; acct?: 'bank' | 'card'; openImport?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [err, setErr] = useState('');
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let stop: (() => void) | undefined, dead = false;
    (async () => {
      try {
        const raw = (await asJson(await fetch('/api/fin/data', { cache: 'no-store' }))) as Raw;
        if (dead || !host.current) return;
        const root = host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' });
        root.innerHTML = view === 'wallet' ? `<style>${WALLET_CSS}</style><div id="wal"></div>` : `<style>${FIN_CSS}</style>${SHELL}`;
        const api = {
          save: (out: unknown) => fetch('/api/fin/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(out) }).then(asJson),
          remove: (body: unknown) => fetch('/api/fin/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(asJson),
          importFile: (f: File, grp: string, kind: string) => { const fd = new FormData(); fd.append('file', f); fd.append('grp', grp); fd.append('kind', kind); return fetch('/api/fin/import', { method: 'POST', body: fd }).then(asJson); },
          meta: (body: unknown) => fetch('/api/fin/meta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(asJson),
          reload: () => setNonce((n) => n + 1),
        };
        stop = view === 'wallet' ? startWallet(root, prepare(raw), api) : startFin(root, prepare(raw), view, api, { acct, openImport: openImport && nonce === 0 });
        setState('ready');
      } catch (e) { if (!dead) { setErr((e as Error).message); setState('error'); } }
    })();
    return () => { dead = true; stop?.(); };
  }, [view, acct, openImport, nonce]);

  // The workspace lives in a shadow root, so the page's theme is passed in as a class on its host element.
  useEffect(() => {
    const sync = () => host.current?.classList.toggle('dk', document.documentElement.getAttribute('data-theme') === 'dark');
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);

  return (
    <>
      {state === 'loading' && <div className="card" style={{ padding: 24 }}>Loading…</div>}
      {state === 'error' && <div className="card" style={{ padding: 24 }}>Could not load: {err}. <button type="button" className="btn" onClick={() => setNonce((n) => n + 1)}>Try again</button></div>}
      <div ref={host} />
    </>
  );
}
