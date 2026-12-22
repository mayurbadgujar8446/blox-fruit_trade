import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { AdminClient } from '@/components/AdminClient';
import { getCurrentUser } from '@/lib/user-auth';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/sign-in?next=/admin');
  }
  if (!user.isAdmin) {
    return (
      <div className="max-w-md mx-auto mt-10 panel rounded-2xl p-6 space-y-4 text-center">
        <div className="w-12 h-12 mx-auto rounded-xl bg-[#7C3424]/18 border border-[#7C3424]/60 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 text-[var(--accent-rust-text)]" />
        </div>
        <div className="space-y-1">
          <h1 className="font-display font-bold text-xl text-ink">Access Denied</h1>
          <p className="text-sm text-muted">
            Your account does not have admin permissions.
          </p>
        </div>
        <Link
          href="/"
          prefetch={false}
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#A1991C] text-[#14141C] text-sm font-semibold hover:bg-[#b8af24]"
        >
          Back to Value List
        </Link>
      </div>
    );
  }
  return <AdminClient adminEmail={user.email} />;
}
