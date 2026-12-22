import { TradesClient } from '@/components/TradesClient';
import { getVotesByVoterAsync, listListingsAsync } from '@/lib/store';
import { getValues } from '@/lib/upstream';
import { getCurrentUser } from '@/lib/user-auth';
import { getVoterKey } from '@/lib/voter';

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
  const voterKey = await getVoterKey(user);
  const userVotes = await getVotesByVoterAsync(voterKey);
  return (
    <TradesClient
      initialListings={listings}
      initialUserVotes={userVotes}
      items={values.items}
      initialUser={user}
      prefillOffer={params.offer}
      prefillWant={params.want}
    />
  );
}
