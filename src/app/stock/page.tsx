import { StockClient } from '@/components/StockClient';
import { getStock } from '@/lib/upstream';

export const revalidate = 60;

export default async function StockPage() {
  const initial = await getStock();
  return <StockClient initial={initial} />;
}
