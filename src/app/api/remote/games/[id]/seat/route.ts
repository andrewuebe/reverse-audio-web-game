// POST /api/remote/games/[id]/seat: "That's me, on a new browser". Body: { "seat": 1 | 2 }.
import { handle, jsonBody, tokenOf } from '@/remote/server/http';
import { moveRemoteSeat } from '@/remote/server/service';

export async function POST(request: Request, ctx: RouteContext<'/api/remote/games/[id]/seat'>) {
  const { id } = await ctx.params;
  const body = await jsonBody(request);
  return handle(request, (deps) => moveRemoteSeat(deps, id, { seat: body.seat, token: tokenOf(request) }));
}
