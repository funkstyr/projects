import { describe, expect, it } from "vitest";

import { uid } from "../_ids-test-utils";
import { makeIdCounter, makeRoom } from "./_room-test-utils";
import { RoyaltyTable } from "./_table-harness";
import { royaltyReducer } from "./reducer";
import { claim, release, seatAtNextDeal, start } from "./seating";
import type { RoyaltyState } from "./types";

const BOT = { kind: "bot", strategy: "hard" };

function ctx(fromUserId: string) {
  return { now: () => 1000, nextEventId: makeIdCounter(), fromUserId: uid(fromUserId) };
}

function lobby(): RoyaltyState {
  return royaltyReducer.initialState(makeRoom());
}

describe("claim", () => {
  it("takes the lowest bot Seat between Games, sent as the whole seating", () => {
    const result = claim(lobby(), ctx("bob"));

    expect(result.ok && result.state.occupancy[0]).toEqual({
      kind: "human",
      userId: "bob",
      seatedAtGame: 1,
    });
    expect(result.ok && result.emit).toEqual([
      expect.objectContaining({
        kind: "royalty.seat_changed",
        from: "bob",
        payload: {
          occupancy: [expect.objectContaining({ userId: "bob" }), BOT, BOT, BOT],
          queue: [],
        },
      }),
    ]);
  });

  it("queues a claim made mid-Game", () => {
    const table = new RoyaltyTable();

    table.deal(1);

    const result = claim(table.state, ctx("bob"));

    expect(result.ok && [result.state.occupancy[0], result.state.queue]).toEqual([BOT, ["bob"]]);
  });

  it("queues a claim made during a Tribute: it's part of the next deal", () => {
    const table = new RoyaltyTable();

    table.deal(1);
    table.playOut();
    table.deal(2);

    expect(table.state.tribute).not.toBeNull();

    const result = claim(table.state, ctx("bob"));

    expect(result.ok && result.state.queue).toEqual(["bob"]);
  });

  it("refuses a second claim from a seated Player", () => {
    const seated = claim(lobby(), ctx("bob"));

    expect(seated.ok && claim(seated.state, ctx("bob"))).toEqual({
      ok: false,
      reason: "already_seated",
    });
  });
});

describe("release", () => {
  it("gives the Seat back to a bot at once", () => {
    const seated = claim(lobby(), ctx("bob"));
    const released = seated.ok ? release(seated.state, uid("bob"), uid("bob"), ctx("bob")) : seated;

    expect(released.ok && released.state.occupancy[0]).toEqual(BOT);
  });

  it("refuses someone with no Seat and no place in the queue", () => {
    expect(release(lobby(), uid("bob"), uid("bob"), ctx("bob"))).toEqual({
      ok: false,
      reason: "not_seated",
    });
  });
});

describe("start", () => {
  it("closes the lobby once", () => {
    const started = start(lobby(), ctx("alice"));

    expect(started.ok && started.state.started).toBe(true);
    expect(started.ok && start(started.state, ctx("alice"))).toEqual({
      ok: false,
      reason: "already_started",
    });
  });
});

describe("seatAtNextDeal", () => {
  it("is null when nobody waits", () => {
    expect(seatAtNextDeal(lobby(), ctx("system"))).toBeNull();
  });

  it("seats the queue's front in a bot Seat for the next Game", () => {
    const table = new RoyaltyTable();

    table.deal(1);
    table.send({ kind: "royalty.claim_seat", payload: {} }, "bob");
    table.playOut();

    const seated = seatAtNextDeal(table.state, ctx("system"));

    expect(seated?.state.occupancy[0]).toEqual({
      kind: "human",
      userId: uid("bob"),
      seatedAtGame: 2,
    });
    expect(seated?.state.queue).toEqual([]);
    expect(seated?.event.kind).toBe("royalty.seat_changed");
  });
});
