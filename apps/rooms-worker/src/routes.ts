import { type } from "arktype";

import { roomSlug } from "@projects/room-protocol/ids";
import type { RoomSlug } from "@projects/room-protocol/ids";

// The slug part matches `roomSlug` in `@projects/room-protocol/room-intents`.
const ROOM_PATH = /^\/ws\/room\/([A-Za-z0-9]{4,32})$/;

// The Room slug in a `/ws/room/:slug` path, or null for any other path. The
// Worker routes on it and the RoomObject reads it back from the same request.
export function roomSlugOf(pathname: string): RoomSlug | null {
  const slug = roomSlug(ROOM_PATH.exec(pathname)?.[1] ?? "");

  return slug instanceof type.errors ? null : slug;
}

export const LOBBY_PATH = "/lobby";

// The one Room a Quick match should join, if any is waiting.
export const LOBBY_QUICK_PATH = "/lobby/quick";
