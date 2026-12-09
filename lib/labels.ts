export const BANK_WITHDRAWAL_CATS: Record<string, string> = {
  operating_expense: 'Operating expense',
  accrual_payment: 'Pays accrued expense',
  card_settlement: 'Card bill settlement',
  non_operating: 'Non-operating',
  internal_transfer: 'Internal transfer',
};
export const BANK_DEPOSIT_CATS: Record<string, string> = {
  operating_income: 'Operating income',
  non_operating_income: 'Non-operating',
  internal_transfer: 'Internal transfer',
};
export const CARD_CATS: Record<string, string> = { operating: 'Operating expense', non_operating: 'Non-operating' };
export const CARD_TYPES: Record<string, string> = { purchase: 'Purchase', refund: 'Refund', payment: 'Payment' };
