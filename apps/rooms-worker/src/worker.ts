import { CLIENT_ERROR_PATH } from "@projects/room-server/client-error-beacon";
import type { ClientErrorBeacon } from "@projects/room-server/client-error-beacon";
import { isAllowedOrigin } from "@projects/room-server/origin";

import { workerClientErrors } from "./client-errors";
import { LOBBY_NAME } from "./lobby-object";
import { roomKindOf } from "./room-kinds";
import { LOBBY_PATH, LOBBY_QUICK_PATH, roomSlugOf } from "./routes";
import { envOnce, misconfigured } from "./worker-env";

export { LobbyObject } from "./lobby-object";

export { RoomObject } from "./room-object";

const checkedEnv = envOnce();

// One beacon per isolate: see client-errors.ts.
let beacon: ClientErrorBeacon | undefined;

// Routes `/ws/room/:slug` to that Room's Durable Object, the same path the
// Bun server serves, so a client only swaps the host to move between them.
// `GET /lobby?kind=` reads the public Rooms waiting for a player, and
// `GET /lobby/quick?kind=` the one a Quick match should join, and `POST /client-errors`
// takes a crash report.
export default {
  fetch(request, env): Response | Promise<Response> {
    const checked = checkedEnv(env);

    if (!checked.ok) {
      return misconfigured(checked.problem);
    }

    const url = new URL(request.url);

    if (url.pathname === CLIENT_ERROR_PATH) {
      beacon ??= workerClientErrors(checked.origins);

      return beacon(request, request.headers.get("CF-Connecting-IP") ?? "unknown");
    }

    const slug = roomSlugOf(url.pathname);
    const isLobby = url.pathname === LOBBY_PATH || url.pathname === LOBBY_QUICK_PATH;

    if (slug === null && !isLobby) {
      return new Response("Not found", { status: 404 });
    }

    // Checked here, before any Durable Object is touched, so a refused
    // request costs no DO request.
    const origin = request.headers.get("Origin");

    if (origin === null || !isAllowedOrigin(origin, checked.origins)) {
      return new Response("Forbidden origin", { status: 403 });
    }

    if (slug !== null) {
      return env.ROOM.getByName(slug).fetch(request);
    }

    return lobby(request, url, origin, env);
  },
} satisfies ExportedHandler<Env>;

async function lobby(request: Request, url: URL, origin: string, env: Env): Promise<Response> {
  // The Lobby is read cross-origin by the Pages site; only allowed origins
  // reach this point, so the one asking is the one echoed back.
  const headers = {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Cache-Control": "no-store",
  };

  if (request.method !== "GET") {
    return new Response("Method not allowed", { status: 405, headers });
  }

  const kind = roomKindOf(url.searchParams.get("kind"));

  if (kind === null) {
    return new Response("Unknown kind", { status: 400, headers });
  }

  const stub = env.LOBBY.getByName(LOBBY_NAME);

  if (url.pathname === LOBBY_QUICK_PATH) {
    return Response.json({ room: await stub.quickMatch(kind) }, { headers });
  }

  return Response.json({ rooms: await stub.open(kind) }, { headers });
}
