import { describe, expect, it } from "vitest";

import { ROOM_KINDS } from "@projects/room-protocol/room-kind";
import { registerRoomKinds, roomKindModule } from "@projects/room-server/room-kinds";

import { gameRoomKinds } from "./room-kinds";

describe("the server's Room kinds", () => {
  it("runs a module for every protocol Room kind", () => {
    registerRoomKinds(Object.values(gameRoomKinds));

    expect(ROOM_KINDS.map((kind) => roomKindModule(kind).kind)).toEqual([...ROOM_KINDS]);
  });

  it("files each game module under its own kind", () => {
    for (const [kind, module] of Object.entries(gameRoomKinds)) {
      expect(module.kind).toBe(kind);
    }
  });
});
