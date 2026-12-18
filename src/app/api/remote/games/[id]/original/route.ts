// POST /api/remote/games/[id]/original: the next sound, from either seat, while none is in play.
import { clipBody, handle, metaOf, tooLarge } from '@/remote/server/http';
import { submitRemoteOriginal } from '@/remote/server/service';

export async function POST(request: Request, ctx: RouteContext<'/api/remote/games/[id]/original'>) {
  const { id } = await ctx.params;
  const body = await clipBody(request);
  if (!body) return tooLarge();
  return handle(request, (deps) => submitRemoteOriginal(deps, id, metaOf(request), body));
}
