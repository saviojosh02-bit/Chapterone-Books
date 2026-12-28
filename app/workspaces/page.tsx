import { requireUser } from '@/lib/auth';
import { levelFor } from '@/lib/access';
import { firstNameFromEmail, WORKSPACES } from '@/lib/workspaces';
import WorkspacePicker from '@/components/WorkspacePicker';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Choose a workspace · Chapterone Academy' };

export default async function Workspaces({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const user = await requireUser();
  const { denied } = await searchParams;
  return <WorkspacePicker first={firstNameFromEmail(user.email)} isAdmin={user.role === 'admin'} denied={!!denied}
    allowed={WORKSPACES.filter((w) => levelFor(user, w.key) !== 'none').map((w) => w.key)} />;
}
