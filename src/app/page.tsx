import { ValueListClient } from '@/components/ValueListClient';
import { getValues } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const initial = await getValues();
  return <ValueListClient initial={initial} />;
}
