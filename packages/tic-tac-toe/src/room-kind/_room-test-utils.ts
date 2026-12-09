import type { RoomRow } from "@projects/room-protocol/room-kind";

import { slugOf, uid } from "../_ids-test-utils";

// The Room row a reducer test starts from; a reducer reads only its id and
// creator.
export function makeRoom(): RoomRow {
  return {
    id: "room-1",
    slug: slugOf("slug1"),
    kind: "tictactoe",
    name: null,
    createdBy: uid("alice"),
    createdAt: 0,
  };
}

// Event ids in order, as the host would assign them.
export function makeIdCounter(): () => string {
  let n = 0;

  return () => `id-${++n}`;
}
