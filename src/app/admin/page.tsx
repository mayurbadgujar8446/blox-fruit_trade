import { AdminClient } from '@/components/AdminClient';
import { isAdminAuthenticated } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  return <AdminClient initialAuthenticated={authenticated} />;
}
