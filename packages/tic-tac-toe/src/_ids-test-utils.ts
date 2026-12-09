import { intentId, roomSlug, userId } from "@projects/room-protocol/ids";
import type { IntentId, RoomSlug, UserId } from "@projects/room-protocol/ids";

// Branded ids for tests, so a test passes `slugOf("abcd")`, never a cast.

export const uid = (value: string): UserId => userId.assert(value);

export const iid = (value: string): IntentId => intentId.assert(value);

export const slugOf = (value: string): RoomSlug => roomSlug.assert(value);
