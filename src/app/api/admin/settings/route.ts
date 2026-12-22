import { NextRequest, NextResponse } from 'next/server';
import { isAdminAuthenticated } from '@/lib/auth';
import { updateStore } from '@/lib/store';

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

  const next = updateStore((store) => {
    if (typeof body.proxyEnabled === 'boolean') {
      store.settings.proxyEnabled = body.proxyEnabled;
    }
    if (typeof body.announcement === 'string') {
      store.settings.announcement = body.announcement.trim().slice(0, 240);
    }
    if (body.manualStock) {
      store.manualStock = {
        enabled: body.manualStock.enabled ?? store.manualStock.enabled,
        normalNames: Array.isArray(body.manualStock.normalNames)
          ? body.manualStock.normalNames.map((s) => s.trim()).filter(Boolean)
          : store.manualStock.normalNames,
        mirageNames: Array.isArray(body.manualStock.mirageNames)
          ? body.manualStock.mirageNames.map((s) => s.trim()).filter(Boolean)
          : store.manualStock.mirageNames,
        updatedAt: new Date().toISOString(),
      };
    }
    return store;
  });

  return NextResponse.json({ settings: next.settings, manualStock: next.manualStock });
}
