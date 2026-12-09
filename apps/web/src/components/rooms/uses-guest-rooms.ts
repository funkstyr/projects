import { env } from "@projects/env/web";

// Game Rooms are guest Rooms on the Cloudflare rooms-worker when
// `VITE_ROOM_HOST` is set (with its Lobby: Visibility, Open games, Quick
// match), otherwise signed-in Rooms on the Bun server. Its own module: the
// open-Room gate runs in route options, so whatever it imports ships in the
// entry chunk, and `room-endpoint.ts` brings the whole Room backend.
export const usesGuestRooms: boolean = env.VITE_ROOM_HOST !== undefined;
