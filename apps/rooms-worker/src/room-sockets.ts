import { type } from "arktype";

import type { EventEnvelope } from "@projects/room-protocol/envelope";
import { userId as userIdSchema } from "@projects/room-protocol/ids";
import type { UserId } from "@projects/room-protocol/ids";
import type { SeatHolder } from "@projects/room-protocol/room-kind";

import type { LoadedRoom } from "./room-loader";
import type { IntentGate } from "./room-session";

// What each hibernatable socket remembers about its viewer. Null is a
// Spectator (no guest secret on the handshake).
const attachment = type({ viewerId: userIdSchema.or("null") });

export type Attachment = typeof attachment.infer;

// Attachments survive hibernation as structured clones; a socket accepted by
// an older deploy may carry another shape, so it is parsed, not trusted.
export function attachmentOf(ws: Pick<WebSocket, "deserializeAttachment">): Attachment {
  const parsed = attachment(ws.deserializeAttachment());

  return parsed instanceof type.errors ? { viewerId: null } : parsed;
}

export function roleOf(viewerId: UserId | null): "guest" | "spectator" {
  return viewerId === null ? "spectator" : "guest";
}

// The Players holding Seats now; none before the Room is founded or in a
// kind without Seats.
export function seatHolders(room: LoadedRoom | null): ReadonlyArray<SeatHolder> {
  return room === null ? [] : (room.kindModule.seatHolders?.(room.state) ?? []);
}

// Whether `viewerId` holds a Seat; null in a kind without Seats.
export function holdsSeat(room: LoadedRoom, viewerId: UserId | null): boolean | null {
  if (room.kindModule.seatHolders === undefined) {
    return null;
  }

  return seatHolders(room).some((holder) => holder.userId === viewerId);
}

// What clients may see of `event`, or null to send it nobody. Never falls back
// to the unredacted event when the kind's redaction says null.
export function redactFor(room: LoadedRoom | null, event: EventEnvelope): EventEnvelope | null {
  const redact = room?.kindModule.reducer.redact;

  return redact === undefined ? event : redact(event);
}

// What the intent check reads of `room` for an intent from `viewerId`.
export function intentGate(room: LoadedRoom, viewerId: UserId): IntentGate {
  return {
    closed: room.closed,
    rateLimits: room.kindModule.intentPolicy?.rateLimits ?? [],
    holdsSeat: holdsSeat(room, viewerId),
  };
}
