import { requireUser } from '@/lib/auth';
import { firstNameFromEmail } from '@/lib/workspaces';
import WorkspacePicker from '@/components/WorkspacePicker';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Choose a workspace · Chapterone Academy' };

export default async function Workspaces() {
  const user = await requireUser();
  return <WorkspacePicker first={firstNameFromEmail(user.email)} isAdmin={user.role === 'admin'} />;
}
