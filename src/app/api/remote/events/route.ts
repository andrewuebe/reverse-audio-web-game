// POST /api/remote/events: one anonymous counter from a fixed list. Body: { "e": "mic_blocked" }.
import { handle, jsonBody } from '@/remote/server/http';
import { recordClientEvent } from '@/remote/server/service';

export async function POST(request: Request) {
  const body = await jsonBody(request);
  return handle(request, (deps) => recordClientEvent(deps, body.e));
}
