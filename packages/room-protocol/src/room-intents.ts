import { type } from "arktype";

import { roomSlug } from "./ids";

export const leaveRoomPayload = type({});

export type LeaveRoomPayload = typeof leaveRoomPayload.inferIn;

// Durable: the Room was closed (a Royalty Room by its host). Nothing more is
// played. Connections stay, read-only, so they can follow the host to the
// next Room (`room.next`).
export const roomClosedPayload = type({});

export type RoomClosedPayload = typeof roomClosedPayload.inferIn;

// Durable: the host of a closed Room opened the next one (Play again). Every
// viewer can follow; hosts close every connection once it is broadcast.
export const roomNextPayload = type({ slug: roomSlug });

export type RoomNextPayload = typeof roomNextPayload.inferIn;
