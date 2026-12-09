import { eventPosition, intentId, roomSlug, userId } from "@projects/room-protocol/ids";
import type { EventPosition, IntentId, RoomSlug, UserId } from "@projects/room-protocol/ids";

// Ids from outside the branded code (a DB row, `@projects/api`'s session),
// checked by their schemas. Kept apart from the modules that touch the
// database: `ark check` reads their compiled JS, and can't tell an untyped
// `db` parameter from a Type in a module that imports one.

export function memberId(value: string): UserId {
  return userId.assert(value);
}

export function storedPosition(value: number): EventPosition {
  return eventPosition.assert(value);
}

// A slug from the `room` table, or one the host just made (`generateSlug`).
export function checkedSlug(value: string): RoomSlug {
  return roomSlug.assert(value);
}

// The id of an intent a Room feeds itself (a bot's move, a vacate), from the
// host's event-id source.
export function hostIntentId(value: string): IntentId {
  return intentId.assert(value);
}
