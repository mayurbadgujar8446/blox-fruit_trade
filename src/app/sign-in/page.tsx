import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/AuthForm';
import { getCurrentUser } from '@/lib/user-auth';

export const dynamic = 'force-dynamic';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [user, params] = await Promise.all([getCurrentUser(), searchParams]);
  if (user) {
    const target =
      params.next && params.next.startsWith('/') && !params.next.startsWith('//')
        ? params.next
        : '/trades';
    redirect(target);
  }
  return <AuthForm mode="sign-in" nextPath={params.next} />;
}
