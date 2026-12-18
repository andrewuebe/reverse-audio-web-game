// POST /api/remote/games: seat 1 uploads sound 1 and the game is created (docs/remote-play/PRD.md).
import { clipBody, handle, metaOf, tooLarge } from '@/remote/server/http';
import { createRemoteGame } from '@/remote/server/service';

export async function POST(request: Request) {
  const body = await clipBody(request);
  if (!body) return tooLarge();
  return handle(request, (deps) => createRemoteGame(deps, request.headers.get('x-bw-game'), metaOf(request), body));
}
