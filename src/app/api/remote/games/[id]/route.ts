// GET /api/remote/games/[id]?v=N: the caller's view (204 if unchanged). DELETE: end the game now.
// Neither changes a seat or extends the game's life; GET changes nothing at all.
import { handle, tokenOf } from '@/remote/server/http';
import { deleteRemoteGame, getRemoteGame } from '@/remote/server/service';

export async function GET(request: Request, ctx: RouteContext<'/api/remote/games/[id]'>) {
  const { id } = await ctx.params;
  const raw = new URL(request.url).searchParams.get('v');
  const knownV = raw !== null && /^\d{1,9}$/.test(raw) ? Number(raw) : null;
  return handle(request, (deps) => getRemoteGame(deps, id, tokenOf(request), knownV));
}

export async function DELETE(request: Request, ctx: RouteContext<'/api/remote/games/[id]'>) {
  const { id } = await ctx.params;
  return handle(request, (deps) => deleteRemoteGame(deps, id, tokenOf(request)));
}
