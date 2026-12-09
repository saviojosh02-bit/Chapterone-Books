'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Icon from './Icon';

/** The + in the header: on Revenue it opens the monthly entry panel, elsewhere it goes to statement upload. */
export default function PlusButton() {
  const path = usePathname();
  if (path === '/revenue') return (
    <button type="button" className="circle plus-on" aria-label="Add monthly revenue entry" title="Monthly entry"
      onClick={() => window.dispatchEvent(new Event('revenue-entry:open'))}><Icon name="plus" size={16} /></button>
  );
  return <Link href="/bank/statements" className="circle" aria-label="Upload a statement" title="Upload a statement"><Icon name="plus" size={16} /></Link>;
}
