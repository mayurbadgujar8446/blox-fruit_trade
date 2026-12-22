import { TradesClient } from '@/components/TradesClient';
import { listListingsAsync } from '@/lib/store';
import { getValues } from '@/lib/upstream';
import { getCurrentUser } from '@/lib/user-auth';

export const dynamic = 'force-dynamic';

export default async function TradesPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string; want?: string }>;
}) {
  const [values, listings, user, params] = await Promise.all([
    getValues(),
    listListingsAsync(),
    getCurrentUser(),
    searchParams,
  ]);
  return (
    <TradesClient
      initialListings={listings}
      items={values.items}
      initialUser={user}
      prefillOffer={params.offer}
      prefillWant={params.want}
    />
  );
}
