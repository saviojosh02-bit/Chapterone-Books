'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';
import PlusButton from './PlusButton';
import { wsForPath } from '@/lib/workspaces';

/** Header actions only: the sections now live in the left rail. Shown where a page has an action (import, withdrawals awaiting mapping). */
export default function TopNav({ awaiting }: { user?: { name: string; email: string; role: string }; awaiting: number }) {
  const path = usePathname();
  const ws = wsForPath(path);
  const wd = path.startsWith('/expenses');
  return (
    <header className="tn tn-solo">
      <div className="tn-act">
        {ws.key === 'finance' && <PlusButton />}
        {wd && <Link href="/bank" className="tn-pill" title="Withdrawals awaiting mapping" aria-label={`${awaiting} withdrawals awaiting mapping`}>
          <Icon name="expenses" size={16} /><span>{awaiting}</span>
        </Link>}
      </div>
    </header>
  );
}
