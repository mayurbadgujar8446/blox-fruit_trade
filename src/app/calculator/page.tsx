import { CalculatorClient } from '@/components/CalculatorClient';
import { getValues } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export default async function CalculatorPage({
  searchParams,
}: {
  searchParams: Promise<{ offer?: string }>;
}) {
  const [initial, params] = await Promise.all([getValues(), searchParams]);
  return <CalculatorClient initial={initial} initialOfferId={params.offer} />;
}
