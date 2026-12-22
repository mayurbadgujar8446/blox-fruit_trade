import { StockClient } from '@/components/StockClient';
import { getStock } from '@/lib/upstream';

export const dynamic = 'force-dynamic';

export default async function StockPage() {
  const initial = await getStock();
  return <StockClient initial={initial} />;
}
