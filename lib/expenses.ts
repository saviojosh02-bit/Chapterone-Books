import 'server-only';
import type postgres from 'postgres';
import { HttpError } from './auth';
import { isMonth } from './months';

export type Line = { bu_id: number; department_id: number | null; category_id: number; accrual_month: string; amount: number; memo?: string };
type Tx = postgres.TransactionSql;

export const cents = (n: number) => Math.round(Number(n) * 100);

export function validateLines(lines: Line[], total: number, label = 'Allocations') {
  if (!Array.isArray(lines) || lines.length === 0) throw new HttpError(400, `${label}: add at least one line`);
  if (lines.length > 50) throw new HttpError(400, `${label}: too many lines`);
  for (const [i, l] of lines.entries()) {
    if (!l.bu_id) throw new HttpError(400, `Line ${i + 1}: choose a business unit`);
    if (!l.category_id) throw new HttpError(400, `Line ${i + 1}: choose an expense category`);
    const m = String(l.accrual_month || '').slice(0, 7);
    if (!isMonth(m)) throw new HttpError(400, `Line ${i + 1}: choose an accrual month`);
    if (!Number.isFinite(Number(l.amount)) || cents(l.amount) <= 0) throw new HttpError(400, `Line ${i + 1}: enter a positive amount`);
  }
  const sum = lines.reduce((s, l) => s + cents(l.amount), 0);
  if (sum !== cents(total)) {
    throw new HttpError(400, `${label} total ₹${(sum / 100).toFixed(2)} must equal the transaction amount ₹${(cents(total) / 100).toFixed(2)}`);
  }
}

/** Removes every mapping on a bank transaction (allocations, accrual links, settlement links). */
export async function clearBank(tx: Tx, id: number) {
  await tx`DELETE FROM allocations WHERE bank_txn_id = ${id}`;
  await tx`DELETE FROM accrual_payments WHERE bank_txn_id = ${id}`;
  await tx`DELETE FROM card_settlements WHERE bank_txn_id = ${id}`;
  await tx`UPDATE bank_transactions SET category = NULL, mapped_by = NULL, mapped_at = NULL WHERE id = ${id}`;
}
export async function clearCard(tx: Tx, id: number) {
  await tx`DELETE FROM allocations WHERE card_txn_id = ${id}`;
  await tx`UPDATE card_transactions SET category = NULL, mapped_by = NULL, mapped_at = NULL WHERE id = ${id}`;
}

/** Inserts allocation lines. sign = -1 for card refunds (expense reduction). */
export async function insertLines(tx: Tx, src: { bank_txn_id?: number; card_txn_id?: number; accrued_expense_id?: number }, lines: Line[], sign = 1) {
  for (const l of lines) {
    await tx`INSERT INTO allocations (bank_txn_id, card_txn_id, accrued_expense_id, bu_id, department_id, category_id, accrual_month, amount, memo)
      VALUES (${src.bank_txn_id ?? null}, ${src.card_txn_id ?? null}, ${src.accrued_expense_id ?? null}, ${l.bu_id}, ${l.department_id || null},
              ${l.category_id}, ${String(l.accrual_month).slice(0, 7) + '-01'}, ${(sign * cents(l.amount)) / 100}, ${String(l.memo ?? '').slice(0, 300)})`;
  }
}

/** Loads a withdrawal (amount < 0) for mapping. */
export async function loadWithdrawal(tx: Tx, id: number) {
  const [t] = await tx`SELECT id, amount, txn_date FROM bank_transactions WHERE id = ${id} FOR UPDATE`;
  if (!t) throw new HttpError(404, 'Bank transaction not found');
  if (t.amount >= 0) throw new HttpError(400, 'Only withdrawals can be mapped to expenses. Classify deposits on the Bank Statements page.');
  return { id: t.id as number, amount: -(t.amount as number), txn_date: t.txn_date as string };
}
export async function loadCharge(tx: Tx, id: number) {
  const [t] = await tx`SELECT id, amount, txn_type, txn_date FROM card_transactions WHERE id = ${id} FOR UPDATE`;
  if (!t) throw new HttpError(404, 'Card transaction not found');
  if (t.txn_type === 'payment') throw new HttpError(400, 'Card payments are matched from the bank withdrawal (Card settlements), not mapped.');
  return { id: t.id as number, amount: t.amount as number, sign: t.txn_type === 'refund' ? -1 : 1, txn_date: t.txn_date as string };
}
