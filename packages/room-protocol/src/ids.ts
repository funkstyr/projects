import { type } from "arktype";
import type { Brand } from "arktype";

// Ids and positions the wire carries, branded so two of them can't be
// swapped: a decoded frame's `userId` is a `UserId`, not just a string.
// Brands are types only (nothing changes at runtime), and a branded value
// is still a plain string or number wherever one is taken. Decoders
// (`decodeIntent`, `decodeEvent`, `parseKnownEvent`) return them branded;
// the types hosts and reducers build frames from (`KnownIntent`,
// `KnownEvent`, the envelopes) stay plain until their call sites move over.

// A signed-in User's id, or a guest's (rooms-worker).
export const userId = type("string >= 1#UserId");

export type UserId = typeof userId.infer;

// The id a client gives each intent it sends, echoed on its rejection.
export const intentId = type("string >= 1#IntentId");

export type IntentId = typeof intentId.infer;

// A durable event's place in its Room's log: counts up, never reused.
export const eventPosition = type("number.integer >= 0#EventPosition");

export type EventPosition = typeof eventPosition.infer;

// The position a reducer stamps on the events it emits: its host places each
// one in the log (`stepRoom`) before it is stored or sent, overwriting this.
export const UNPLACED_POSITION: EventPosition = eventPosition.assert(0);

// A Room's slug as the hosts route it (`/ws/room/:slug`, the rooms-worker's
// ROOM_PATH): never a URL or path.
export const roomSlug = type("/^[A-Za-z0-9]{4,32}$/#RoomSlug");

export type RoomSlug = typeof roomSlug.infer;

// One socket's id on a host. Never on the wire, so it has no schema.
export type ConnectionId = Brand<string, "ConnectionId">;
