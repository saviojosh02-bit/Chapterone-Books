import Link from 'next/link';
import Icon from './Icon';

export default function Topbar({ user }: { user: { name: string; email: string; role: string } }) {
  const first = (user.name || user.email.split('@')[0]).split(' ')[0];
  const initials = (user.name || user.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join('');
  return (
    <header className="welcome">
      <div>
        <div className="welcome-title">Welcome, {first}!</div>
        <div className="welcome-sub">Chapterone Academy finance · invite-only workspace</div>
      </div>
      <div className="welcome-actions">
        <Link href="/bank/statements" className="circle" aria-label="Upload a statement" title="Upload a statement"><Icon name="plus" size={16} /></Link>
        <Link href="/expenses?tab=queue&scope=all-months" className="circle" aria-label="Withdrawals awaiting mapping" title="Withdrawals awaiting mapping"><Icon name="expenses" size={16} /></Link>
        <Link href="/settings" className="avatar" aria-label={`${user.name || user.email} (${user.role})`} title={`${user.email} · ${user.role}`}>{initials}</Link>
      </div>
    </header>
  );
}
