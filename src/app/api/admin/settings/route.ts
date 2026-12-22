import { revalidatePath } from 'next/cache';
import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { saveSettingsAndStockAsync } from '@/lib/store';

export async function PATCH(req: NextRequest) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    proxyEnabled?: boolean;
    announcement?: string;
    manualStock?: {
      enabled?: boolean;
      normalNames?: string[];
      mirageNames?: string[];
    };
  };

  const result = await saveSettingsAndStockAsync(body);
  revalidatePath('/');
  revalidatePath('/calculator');
  revalidatePath('/stock');
  return NextResponse.json(result);
}
