import { CalculatorClient } from '@/components/CalculatorClient';
import { getValues } from '@/lib/upstream';

export const revalidate = 1800;

export default async function CalculatorPage() {
  const initial = await getValues();
  return <CalculatorClient initial={initial} />;
}
