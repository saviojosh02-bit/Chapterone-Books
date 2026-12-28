const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function below100(n: number) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : ''); }
function below1000(n: number) { return (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? below100(n % 100) : ''); }

/** Rupees in words, Indian style: 25906 → "Indian Rupee Twenty Five Thousand Nine Hundred Six Only". */
export function rupeesInWords(amount: number): string {
  const neg = amount < 0; const paise = Math.round(Math.abs(amount) * 100);
  let r = Math.floor(paise / 100); const p = paise % 100;
  const parts: string[] = [];
  const crore = Math.floor(r / 1e7); r %= 1e7;
  const lakh = Math.floor(r / 1e5); r %= 1e5;
  const thou = Math.floor(r / 1e3); r %= 1e3;
  if (crore) parts.push(below1000(crore) + ' Crore');
  if (lakh) parts.push(below100(lakh) + ' Lakh');
  if (thou) parts.push(below100(thou) + ' Thousand');
  if (r) parts.push(below1000(r));
  const rup = parts.join(' ') || 'Zero';
  return `${neg ? 'Minus ' : ''}Indian Rupee ${rup}${p ? ' and ' + below100(p) + ' Paise' : ''} Only`;
}
