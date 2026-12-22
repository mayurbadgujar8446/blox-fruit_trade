import { NextRequest, NextResponse } from 'next/server';
import { voteListingAsync } from '@/lib/store';
import { VOTER_COOKIE, getOrCreateVoterIdentity, isHttpsRequest } from '@/lib/voter';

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

  const { voterKey, newCookieValue } = await getOrCreateVoterIdentity(req);
  const result = await voteListingAsync(id, vote, voterKey);

  const attachCookie = (res: NextResponse) => {
    if (newCookieValue) {
      res.cookies.set(VOTER_COOKIE, newCookieValue, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isHttpsRequest(req),
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
      });
    }
    return res;
  };

  if (result.status === 'not_found') {
    return attachCookie(NextResponse.json({ error: 'Listing not found.' }, { status: 404 }));
  }

  if (result.status === 'already_voted') {
    return attachCookie(
      NextResponse.json(
        {
          error: 'You have already voted on this trade listing.',
          userVote: result.userVote,
          votes: result.votes,
        },
        { status: 409 },
      ),
    );
  }

  return attachCookie(
    NextResponse.json({ userVote: result.userVote, votes: result.votes }),
  );
}
