import { eventPosition, roomSlug, userId } from "@projects/room-protocol/ids";
import type { EventPosition, RoomSlug, UserId } from "@projects/room-protocol/ids";

// Branded ids for tests, so a test passes `slugOf("abcd")`, never a cast.

export const uid = (value: string): UserId => userId.assert(value);

export const slugOf = (value: string): RoomSlug => roomSlug.assert(value);

export const pos = (value: number): EventPosition => eventPosition.assert(value);
