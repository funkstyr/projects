import { beforeEach, describe, expect, it } from "vitest";

import { eraseState } from "@projects/room-protocol/room-kind";
import type { RoomRow } from "@projects/room-protocol/room-kind";

import {
  eventsOfKind,
  makeConnection,
  makeIdCounter,
  makeIntent,
  setupRoomTest,
  snapshotPayload,
} from "./_room-actor-test-utils";
import type { TestDb } from "./_test-utils";
import { chatRoomKind } from "./chat-kind";
import { RoomActor } from "./room-actor";

let testDb: TestDb;
let room: RoomRow;

beforeEach(async () => {
  ({ testDb, room } = await setupRoomTest());
});

// Chat, with a redaction that sends no message anybody: what a kind does with
// an event it can't read (Royalty's fails closed).
const silenced = eraseState({
  ...chatRoomKind,
  reducer: { ...chatRoomKind.reducer, redact: () => null },
});

describe("RoomActor — an event its kind redacts to nothing", () => {
  it("broadcasts it to no connection, and leaves it out of a late joiner's snapshot", async () => {
    const actor = new RoomActor(room, silenced, {
      db: testDb,
      now: () => 2000,
      nextEventId: makeIdCounter(),
    });

    const alice = makeConnection("c-a", "alice");
    const bob = makeConnection("c-b", "bob");

    await actor.attach(alice);
    await actor.attach(bob);
    await actor.submit(alice, makeIntent("secret", "i-1"));

    const carol = makeConnection("c-c", "carol");

    await actor.attach(carol);

    expect(eventsOfKind(alice, "chat.message_sent")).toEqual([]);
    expect(eventsOfKind(bob, "chat.message_sent")).toEqual([]);

    const [snapshot] = eventsOfKind(carol, "room.snapshot");

    expect(snapshot).toBeDefined();
    expect(snapshotPayload(snapshot!).recentEvents).toEqual([]);
  });
});
