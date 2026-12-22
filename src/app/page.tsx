import { ValueListClient } from '@/components/ValueListClient';
import { getValues } from '@/lib/upstream';

export const revalidate = 1800;

export default async function HomePage() {
  const initial = await getValues();
  return <ValueListClient initial={initial} />;
}
