import Link from 'next/link';
export default function RevTabs({ active }: { active: 'billing' | 'cash' }) {
  return (
    <div className="cf-tabs">
      <Link href="/revenue" className={active === 'billing' ? 'on' : ''}>Billing</Link>
      <Link href="/revenue/cash" className={active === 'cash' ? 'on' : ''}>Cash flow</Link>
    </div>
  );
}
