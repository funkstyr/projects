import { eventPosition, userId } from "@projects/room-protocol/ids";
import type { ConnectionId, EventPosition, UserId } from "@projects/room-protocol/ids";

// Branded ids for tests, so a test passes `uid("u1")`, never a cast.

export const uid = (value: string): UserId => userId.assert(value);

export const pos = (value: number): EventPosition => eventPosition.assert(value);

export function cid(value: string): ConnectionId {
  // SAFETY: a test's stand-in for one socket's id; ws-upgrade's newConnectionId is
  // the only constructor outside tests, and ConnectionId has no wire schema.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- tests' only ConnectionId constructor (see SAFETY)
  return value as ConnectionId;
}
