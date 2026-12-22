import { TradesClient } from '@/components/TradesClient';
import { readStore } from '@/lib/store';
import { getValues } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export default async function TradesPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string; want?: string }>;
}) {
  const [values, params] = await Promise.all([getValues(), searchParams]);
  const store = readStore();
  return (
    <TradesClient
      initialListings={store.listings}
      items={values.items}
      prefillOffer={params.offer}
      prefillWant={params.want}
    />
  );
}
