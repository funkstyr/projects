import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { roomEvent } from "@projects/db/schema/room";
import { eraseState } from "@projects/room-protocol/room-kind";
import type { RoomRow } from "@projects/room-protocol/room-kind";

import {
  eventsOfKind,
  makeConnection,
  makeIdCounter,
  makeIntent,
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

// Chat whose step emits its message, then a copy past the schema's 2000-character limit:
// TypeScript takes any string, the wire schema doesn't, so replay would drop the copy.
const overLong = eraseState({
  ...chatRoomKind,
  reducer: {
    ...chatRoomKind.reducer,
    handle: (state, intent, ctx) => {
      const result = chatRoomKind.reducer.handle(state, intent, ctx);

      if (!result.ok) {
        return result;
      }

      const copies = result.emit.flatMap((event) =>
        event.kind === "chat.message_sent"
          ? [event, { ...event, id: ctx.nextEventId(), payload: { text: "x".repeat(2001) } }]
          : [event],
      );

      return { ...result, emit: copies };
    },
  },
});

describe("RoomActor — a durable event that wouldn't decode at replay", () => {
  it("throws the step, and stores and sends none of its events", async () => {
    const actor = new RoomActor(room, overLong, {
      db: testDb,
      now: () => 2000,
      nextEventId: makeIdCounter(),
    });

    const alice = makeConnection("c-a", "alice");

    await actor.attach(alice);

    await expect(actor.submit(alice, makeIntent("hi", "i-1"))).rejects.toThrow(
      /chat\.message_sent wouldn't decode at replay/,
    );

    const stored = await testDb
      .select({ kind: roomEvent.kind })
      .from(roomEvent)
      .where(eq(roomEvent.roomId, room.id));

    expect(stored.map((row) => row.kind)).not.toContain("chat.message_sent");
    expect(eventsOfKind(alice, "chat.message_sent")).toEqual([]);
  });
});
