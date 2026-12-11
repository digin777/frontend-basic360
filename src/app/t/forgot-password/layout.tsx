import { redirect } from 'next/navigation';
import { auth } from '@/auth';

/**
 * Pages for people who are not signed in. Someone who already has a valid session is sent to the dashboard instead of
 * being shown the form. `auth()` verifies the session token (an expired or tampered cookie counts as signed out), so a
 * stale cookie can never cause a redirect loop with the dashboard.
 */
export default async function SignedOutOnlyLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (session?.user && !session.error) redirect('/dashboard');
  return <>{children}</>;
}
