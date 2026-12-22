import { NextRequest, NextResponse } from 'next/server';
import { updateStore } from '@/lib/store';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { vote?: string };
  const vote = body.vote;
  if (vote !== 'w' && vote !== 'f' && vote !== 'l') {
    return NextResponse.json({ error: 'Vote must be w, f, or l.' }, { status: 400 });
  }

  let updatedVotes: { w: number; f: number; l: number } | null = null;
  updateStore((store) => {
    const found = store.listings.find((l) => l.id === id);
    if (found) {
      found.votes[vote] += 1;
      updatedVotes = { ...found.votes };
    }
    return store;
  });

  if (!updatedVotes) {
    return NextResponse.json({ error: 'Listing not found.' }, { status: 404 });
  }
  return NextResponse.json({ votes: updatedVotes });
}
