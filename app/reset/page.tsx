import SetPasswordForm from '@/components/SetPasswordForm';
export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = '' } = await searchParams;
  return <SetPasswordForm title="Choose a new password" eyebrow="Password recovery" endpoint="/api/auth/reset" token={token} />;
}
