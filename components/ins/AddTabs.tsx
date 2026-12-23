import Link from 'next/link';

/** Switch between adding one customer and adding many at once. */
export default function AddTabs({ on }: { on: 'one' | 'bulk' }) {
  return <div className="ix-tabs"><Link href="/insights/revenue/customers/new" className={on === 'one' ? 'on' : ''}>One customer</Link><Link href="/insights/revenue/customers/bulk" className={on === 'bulk' ? 'on' : ''}>Bulk add</Link></div>;
}
