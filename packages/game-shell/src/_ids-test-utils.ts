import { roomSlug } from "@projects/room-protocol/ids";
import type { RoomSlug } from "@projects/room-protocol/ids";

// Branded ids for tests, so a test passes `slugOf("abcd")`, never a cast.

export const slugOf = (value: string): RoomSlug => roomSlug.assert(value);
