'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';

/** The + in the header: on Revenue and Razorpay it is hidden (they have their own import button), elsewhere it goes to statement upload. */
export default function PlusButton() {
  const path = usePathname();
  if (path === '/revenue' || path === '/razorpay') return null;
  if (['/bank', '/expenses', '/payroll'].some((p) => path === p)) return (
    <button type="button" className="circle" aria-label="Import a statement or the payroll register" title="Import a file"
      onClick={() => window.dispatchEvent(new Event('fin:import'))}><Icon name="plus" size={16} /></button>
  );
  return <Link href="/bank?import=1" className="circle" aria-label="Import a statement" title="Import a file"><Icon name="plus" size={16} /></Link>;
}
