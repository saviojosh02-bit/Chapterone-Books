import { currentMonth, isMonth } from './months';
export type SP = Promise<Record<string, string | string[] | undefined>>;
export function str(v: string | string[] | undefined) { return Array.isArray(v) ? v[0] : v; }
export function monthParam(v: string | string[] | undefined) { const s = str(v); return isMonth(s) ? s : currentMonth(); }
export function intParam(v: string | string[] | undefined) { const n = Number(str(v)); return Number.isInteger(n) && n > 0 ? n : undefined; }
