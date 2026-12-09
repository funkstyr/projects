import { eventPosition, userId } from "@projects/room-protocol/ids";
import type { EventPosition, UserId } from "@projects/room-protocol/ids";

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
