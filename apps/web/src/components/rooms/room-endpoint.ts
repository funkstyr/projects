import { env } from "@projects/env/web";
import { guestRoomBackend, serverRoomBackend } from "@projects/game-shell/room-backend";
import type { RoomBackend, RoomKind } from "@projects/game-shell/room-backend";
import { roomSocketOptions, storedGuestSecret } from "@projects/room-client/room-endpoint";
import type { RoomSocketOptions } from "@projects/room-client/room-endpoint";
import type { RoomSlug } from "@projects/room-protocol/ids";
import { client } from "@/utils/orpc";

// The Bun server's room.create, as the backend opens a Room with it.
type CreateRoom = (input: { kind: RoomKind }) => Promise<{ slug: RoomSlug }>;

// Guest Rooms (with a Lobby) on the rooms-worker at `roomHost`, else
// signed-in Rooms on the Bun server, opened with `createRoom`.
export function roomBackendFor(roomHost: string | undefined, createRoom: CreateRoom): RoomBackend {
  if (roomHost !== undefined) {
    return guestRoomBackend(roomHost, { chat: env.VITE_GUEST_ROOM_CHAT });
  }

  return serverRoomBackend(env.VITE_SERVER_URL, async (kind) => (await createRoom({ kind })).slug);
}

// The app's: `VITE_ROOM_HOST` picks (`usesGuestRooms`).
export const roomBackend: RoomBackend = roomBackendFor(env.VITE_ROOM_HOST, (input) =>
  client.room.create(input),
);

// Chat Rooms only live on the Bun server, whatever `VITE_ROOM_HOST` says.
export function serverRoomSocketOptions(slug: RoomSlug): RoomSocketOptions {
  return roomSocketOptions(slug, {
    serverUrl: env.VITE_SERVER_URL,
    roomHost: undefined,
    guestSecret: storedGuestSecret,
  });
}
