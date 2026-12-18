// POST /api/remote/games/[id]/attempt: the copier's take. Claims seat 2 if it is open.
import { clipBody, handle, metaOf, tooLarge } from '@/remote/server/http';
import { submitRemoteAttempt } from '@/remote/server/service';

export async function POST(request: Request, ctx: RouteContext<'/api/remote/games/[id]/attempt'>) {
  const { id } = await ctx.params;
  const body = await clipBody(request);
  if (!body) return tooLarge();
  return handle(request, (deps) => submitRemoteAttempt(deps, id, metaOf(request), body));
}
