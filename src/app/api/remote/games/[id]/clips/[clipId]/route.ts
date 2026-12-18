// GET /api/remote/games/[id]/clips/[clipId]: one clip's WAV bytes, never cached.
import { handle, tokenOf } from '@/remote/server/http';
import { getRemoteClip } from '@/remote/server/service';

export async function GET(request: Request, ctx: RouteContext<'/api/remote/games/[id]/clips/[clipId]'>) {
  const { id, clipId } = await ctx.params;
  return handle(request, (deps) => getRemoteClip(deps, id, clipId, tokenOf(request)));
}
