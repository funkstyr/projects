import { beforeEach, describe, expect, it } from "vitest";

import { eraseState } from "@projects/room-protocol/room-kind";
import type { RoomRow } from "@projects/room-protocol/room-kind";

import {
  eventsOfKind,
  makeConnection,
  makeIdCounter,
  makeIntent,
  rejectionPayload,
  setupRoomTest,
} from "./_room-actor-test-utils";
import type { TestDb } from "./_test-utils";
import { chatRoomKind } from "./chat-kind";
import { RoomActor } from "./room-actor";

let testDb: TestDb;
let room: RoomRow;

beforeEach(async () => {
  ({ testDb, room } = await setupRoomTest());
});

function makeActor(): RoomActor {
  return new RoomActor(room, eraseState(chatRoomKind), {
    db: testDb,
    now: () => 1000,
    nextEventId: makeIdCounter(),
  });
}

describe("RoomActor — each intent applied at most once", () => {
  it("applies an envelope sent twice once, and refuses the repeat as duplicate_intent", async () => {
    const actor = makeActor();
    const alice = makeConnection("c-a", "alice");
    await actor.attach(alice);

    // As PartySocket does on reconnect: the queued envelope again, same id.
    const hello = makeIntent("hello", "i-1");
    await actor.submit(alice, hello);
    await actor.submit(alice, hello);

    expect(eventsOfKind(alice, "chat.message_sent")).toHaveLength(1);

    const rejections = eventsOfKind(alice, "room.intent_rejected").map(rejectionPayload);
    expect(rejections).toEqual([{ intentId: "i-1", reason: "duplicate_intent" }]);
  });

  it("takes the same intent id from another Member: ids are each client's own", async () => {
    const actor = makeActor();
    const alice = makeConnection("c-a", "alice");
    const bob = makeConnection("c-b", "bob");
    await actor.attach(alice);
    await actor.attach(bob);

    await actor.submit(alice, makeIntent("from alice", "i-1"));
    await actor.submit(bob, makeIntent("from bob", "i-1"));

    expect(eventsOfKind(alice, "chat.message_sent")).toHaveLength(2);
    expect(eventsOfKind(alice, "room.intent_rejected")).toHaveLength(0);
  });

  it("refuses the repeat on the Member's new socket: the reconnect flush", async () => {
    const actor = makeActor();
    const bob = makeConnection("c-b", "bob");
    const first = makeConnection("c-1", "alice");
    await actor.attach(bob);
    await actor.attach(first);
    await actor.submit(first, makeIntent("hello", "i-1"));
    await actor.detach(first);

    // The reconnect flush arrives on the new socket.
    const second = makeConnection("c-2", "alice");
    await actor.attach(second);
    await actor.submit(second, makeIntent("hello", "i-1"));

    expect(eventsOfKind(bob, "chat.message_sent")).toHaveLength(1);
    expect(eventsOfKind(second, "room.intent_rejected").map(rejectionPayload)).toEqual([
      { intentId: "i-1", reason: "duplicate_intent" },
    ]);
  });
});
