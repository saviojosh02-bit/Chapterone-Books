import type { WsKey } from './workspaces';

/** Per-workspace access: none = hidden, view = read only, edit = can make changes in that workspace. */
export type Level = 'none' | 'view' | 'edit';
export type Perms = Partial<Record<WsKey, Level>>;
export const WS_KEYS: WsKey[] = ['finance', 'insights', 'people', 'projects'];

type Who = { role: 'admin' | 'member'; perms: Perms | null };

/** Admins have edit everywhere. A password-only account with no whitelist row keeps today's behaviour (view on every workspace). */
export function levelFor(u: Who, ws: WsKey): Level {
  if (u.role === 'admin') return 'edit';
  if (!u.perms) return 'view';
  const l = u.perms[ws];
  return l === 'edit' || l === 'view' ? l : 'none';
}

/** Which workspace an API path belongs to; null for paths that are not tied to one (sign-in, settings). */
export function wsForApi(path: string): WsKey | null {
  const p = path.replace(/^\/api\//, '');
  if (/^(auth|settings)(\/|$)/.test(p)) return null;
  if (/^(paycalc|payroll|people)(\/|$)/.test(p)) return 'people';
  if (/^(insights|pricing)(\/|$)/.test(p)) return 'insights';
  if (/^projects(\/|$)/.test(p)) return 'projects';
  return 'finance';
}

export function cleanPerms(x: unknown): Perms {
  const out: Perms = {};
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
  for (const k of WS_KEYS) { const v = o[k]; if (v === 'view' || v === 'edit') out[k] = v; }
  return out;
}
