import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_PREFIX = 'https://bloxfruitsvalues.com/media/';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export async function GET(req: NextRequest) {
  const target = req.nextUrl.searchParams.get('url') ?? '';
  if (!target.startsWith(ALLOWED_PREFIX)) {
    return NextResponse.json({ error: 'Invalid image URL' }, { status: 400 });
  }

  try {
    const res = await fetch(target, {
      headers: {
        'user-agent': UA,
        accept: 'image/webp,image/png,image/*,*/*;q=0.8',
        referer: 'https://bloxfruitsvalues.com/',
      },
      signal: AbortSignal.timeout(10_000),
      next: { revalidate: 604800 },
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Upstream HTTP ${res.status}` }, { status: 502 });
    }

    const bytes = await res.arrayBuffer();
    const contentType = res.headers.get('content-type') || 'image/webp';

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'CDN-Cache-Control': 'public, s-maxage=31536000, immutable',
        'Vercel-CDN-Cache-Control': 'public, s-maxage=31536000, immutable',
        'Cross-Origin-Resource-Policy': 'same-origin',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to load image' }, { status: 502 });
  }
}
