import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { roomEvent } from "@projects/db/schema/room";
import type { RoomRow } from "@projects/room-protocol/room-kind";

import { pos, uid } from "./_ids-test-utils";
import { setupRoomTest } from "./_room-actor-test-utils";
import type { TestDb } from "./_test-utils";
import { persistAndPruneEvent } from "./room-actor-persistence";
import { EVENT_LOG_CAP } from "./room-step";

let testDb: TestDb;
let room: RoomRow;
let position = 0;

beforeEach(async () => {
  ({ testDb, room } = await setupRoomTest());
  position = 0;
});

// Batch size for seeding: well under SQLite's bound-variable limit at 7 columns a row.
const SEED_CHUNK = 200;

// Appends `count` durable events of `kind` at the Room's next positions, as
// the Room's own kind `primary` would. All but the last are inserted in bulk
// with no pruning; the last goes through `persistAndPruneEvent`, which prunes
// the whole log by each kind's cap, leaving what one write at a time would
// (one transaction per event made these tests time out on busy CI runners).
async function append(primary: string, kind: string, count: number): Promise<void> {
  const rows = Array.from({ length: count - 1 }, (_, i) => ({
    roomId: room.id,
    position: position + i,
    id: `e-${position + i}`,
    kind,
    fromUserId: uid("alice"),
    payload: "{}",
    ts: 0,
  }));

  for (let start = 0; start < rows.length; start += SEED_CHUNK) {
    // eslint-disable-next-line no-await-in-loop -- chunks are written in order
    await testDb.insert(roomEvent).values(rows.slice(start, start + SEED_CHUNK));
  }

  position += count - 1;

  const ev = {
    kind,
    payload: {},
    id: `e-${position}`,
    ts: 0,
    position: pos(position),
    from: "alice",
  };

  position += 1;

  await persistAndPruneEvent(testDb, room.id, primary, { ...ev, durable: true });
}

async function positionsOf(prefix: string): Promise<Array<number>> {
  const rows = await testDb
    .select({ position: roomEvent.position, kind: roomEvent.kind })
    .from(roomEvent)
    .where(eq(roomEvent.roomId, room.id))
    .orderBy(roomEvent.position);

  return rows.filter((row) => row.kind.startsWith(prefix)).map((row) => row.position);
}

function range(start: number, end: number): Array<number> {
  return Array.from({ length: end - start }, (_, i) => start + i);
}

describe("persistAndPruneEvent — each kind's log is capped on its own", () => {
  it("keeps a Royalty-heavy Room's last 500 chat messages", async () => {
    await append("royalty", "chat.message_sent", EVENT_LOG_CAP + 10);
    await append("royalty", "royalty.passed", EVENT_LOG_CAP + 100);

    expect(await positionsOf("chat.")).toEqual(range(10, EVENT_LOG_CAP + 10));
    expect(await positionsOf("royalty.")).toEqual(
      range(EVENT_LOG_CAP + 110, 2 * EVENT_LOG_CAP + 110),
    );
  });

  it("drops a kind's oldest events once it passes the cap, positions still in order", async () => {
    await append("royalty", "royalty.passed", 5);
    await append("royalty", "chat.message_sent", EVENT_LOG_CAP + 1);

    const chat = await positionsOf("chat.");

    expect(chat).toHaveLength(EVENT_LOG_CAP);
    expect(chat[0]).toBe(6);
    expect(chat.at(-1)).toBe(EVENT_LOG_CAP + 5);
    expect(await positionsOf("royalty.")).toEqual(range(0, 5));
  });

  it("caps a tic-tac-toe Room's moves and membership together, as before", async () => {
    await append("tictactoe", "room.member_joined", 1);
    await append("tictactoe", "tictactoe.moved", EVENT_LOG_CAP);

    expect(await positionsOf("room.")).toEqual([]);
    expect(await positionsOf("tictactoe.")).toEqual(range(1, EVENT_LOG_CAP + 1));
  });

  // The Room stays closed on replay, and out of a Member's open Rooms, only
  // while its log holds `room.closed`.
  it("never prunes room.closed, however many events of any kind follow it", async () => {
    const past = EVENT_LOG_CAP + 100;

    await append("royalty", "royalty.passed", 3);
    await append("royalty", "room.closed", 1);
    await append("royalty", "chat.message_sent", past);
    await append("royalty", "royalty.passed", past);
    await append("royalty", "room.member_left", past);

    expect(await positionsOf("room.closed")).toEqual([3]);
    expect(await positionsOf("chat.")).toHaveLength(EVENT_LOG_CAP);
    expect(
      (await positionsOf("royalty.")).length + (await positionsOf("room.member_left")).length,
    ).toBe(EVENT_LOG_CAP);
  });
});
