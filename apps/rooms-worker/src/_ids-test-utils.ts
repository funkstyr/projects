import { eventPosition, intentId, roomSlug, userId } from "@projects/room-protocol/ids";
import type { EventPosition, IntentId, RoomSlug, UserId } from "@projects/room-protocol/ids";

// Branded ids for tests, so a test passes `uid("alice")`, never a cast.

export const uid = (value: string): UserId => userId.assert(value);

export const iid = (value: string): IntentId => intentId.assert(value);

export const slugOf = (value: string): RoomSlug => roomSlug.assert(value);

export const pos = (value: number): EventPosition => eventPosition.assert(value);
