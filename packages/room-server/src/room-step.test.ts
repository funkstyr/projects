import { describe, expect, it } from "vitest";

import type { EventEnvelope } from "@projects/room-protocol/envelope";
import { InvariantError } from "@projects/room-protocol/invariant";
import type { KnownEvent } from "@projects/room-protocol/kinds";
import type { ActorIntent, KindReducer, RoomRow } from "@projects/room-protocol/room-kind";

import { iid, pos, slugOf, uid } from "./_ids-test-utils";
import {
  checkAppendOrder,
  closesRoom,
  finishesRoom,
  EVENT_LOG_CAP,
  prunedPositions,
  rejectionEnvelope,
  serverEvent,
  replayLog,
  stepRoom,
  viewEnvelope,
} from "./room-step";
import type { LogEntry } from "./room-step";

// A tiny kind: each chat message is counted (durable) and announced with a
// typing blip (transient); "boom" is refused. Its view is the count.
type Count = { messages: number; mine: Record<string, number> };

const counter: KindReducer<Count> = {
  kind: "chat",
  initialState: () => ({ messages: 0, mine: {} }),
  rehydrate: (state, events) => ({ ...state, messages: state.messages + events.length }),
  handle(state, intent, ctx) {
    if (intent.kind !== "chat.send_message") {
      return { ok: false, reason: "unsupported_intent" };
    }

    if (intent.payload.text === "boom") {
      return { ok: false, reason: "not_your_turn" };
    }

    const base = { id: ctx.nextEventId(), ts: ctx.now(), position: pos(0), from: ctx.fromUserId };

    const emit: Array<EventEnvelope> = [
      { ...base, kind: "chat.typing", payload: { userId: ctx.fromUserId }, durable: false },
      { ...base, kind: "chat.message_sent", payload: { text: intent.payload.text }, durable: true },
      { ...base, kind: "chat.message_sent", payload: { text: "again" }, durable: true },
    ];

    const mine = { ...state.mine, [ctx.fromUserId]: (state.mine[ctx.fromUserId] ?? 0) + 1 };

    return {
      ok: true,
      state: { messages: state.messages + 1, mine },
      emit,
      signals: [{ kind: "game_started" }],
    };
  },
  view: (state, viewerUserId) =>
    viewerUserId === null ? null : { kind: "chat.count", payload: state.mine[viewerUserId] ?? 0 },
};

const room: RoomRow = {
  id: "room-1",
  slug: slugOf("slug1"),
  kind: "chat",
  name: null,
  createdBy: uid("alice"),
  createdAt: 0,
};

const clock = { now: () => 50, nextEventId: () => "e-1" };

function send(text: string): ActorIntent {
  return { kind: "chat.send_message", payload: { text }, intentId: iid("i-1") };
}

describe("stepRoom", () => {
  it("positions each durable event from the Room's next position", () => {
    const step = stepRoom(
      counter,
      counter.initialState(room),
      send("hi"),
      uid("alice"),
      pos(7),
      clock,
    );

    expect(step).toMatchObject({
      ok: true,
      nextPosition: 9,
      events: [
        { kind: "chat.typing", position: 7, durable: false },
        { kind: "chat.message_sent", position: 7, from: "alice" },
        { kind: "chat.message_sent", position: 8 },
      ],
    });
  });

  it("returns the next state without touching the old one", () => {
    const before = counter.initialState(room);
    const step = stepRoom(counter, before, send("hi"), uid("alice"), pos(0), clock);

    expect(step).toMatchObject({ ok: true, state: { messages: 1 } });
    expect(before.messages).toBe(0);
  });

  it("passes the reducer's game signals through", () => {
    const step = stepRoom(
      counter,
      counter.initialState(room),
      send("hi"),
      uid("alice"),
      pos(0),
      clock,
    );

    expect(step).toMatchObject({ ok: true, signals: [{ kind: "game_started" }] });
  });

  it("reports a reducer refusal with its reason", () => {
    const step = stepRoom(
      counter,
      counter.initialState(room),
      send("boom"),
      uid("alice"),
      pos(3),
      clock,
    );

    expect(step).toEqual({ ok: false, reason: "not_your_turn" });
  });
});

describe("rejectionEnvelope", () => {
  it("is a transient room.intent_rejected for the sender at the current position", () => {
    expect(rejectionEnvelope("i-9", "not_your_turn", pos(4), clock)).toEqual({
      kind: "room.intent_rejected",
      payload: { intentId: iid("i-9"), reason: "not_your_turn" },
      id: "e-1",
      ts: 50,
      position: 4,
      from: null,
      durable: false,
    });
  });
});

describe("viewEnvelope", () => {
  it("wraps the viewer's view in a transient event", () => {
    const state = { messages: 2, mine: { bob: 2 } };

    expect(viewEnvelope(counter, state, uid("bob"), pos(5), clock)).toEqual({
      kind: "chat.count",
      payload: 2,
      id: "e-1",
      ts: 50,
      position: 5,
      from: null,
      durable: false,
    });
  });

  it("is null when the kind has no view for this viewer", () => {
    expect(viewEnvelope(counter, counter.initialState(room), null, pos(0), clock)).toBeNull();
  });
});

function sent(position: number): KnownEvent {
  return {
    kind: "chat.message_sent",
    payload: { text: "hi" },
    id: `e-${position}`,
    ts: 0,
    position: pos(position),
    from: "alice",
    durable: true,
  };
}

describe("replayLog", () => {
  it("rebuilds the state from the logged events, oldest first", () => {
    const log = [0, 1, 2].map((position) => ({ position: pos(position), event: sent(position) }));
    const replayed = replayLog(counter, counter.initialState(room), log);

    expect(replayed.state.messages).toBe(3);
    expect(replayed.durableEvents.map((e) => e.position)).toEqual([0, 1, 2]);
  });

  it("skips unreadable rows but still counts their position", () => {
    const log = [
      { position: pos(0), event: sent(0) },
      { position: pos(1), event: null },
    ];

    const replayed = replayLog(counter, counter.initialState(room), log);

    expect(replayed.durableEvents).toHaveLength(1);
    expect(replayed.nextPosition).toBe(2);
  });

  it("starts an empty log at position 0", () => {
    expect(replayLog(counter, counter.initialState(room), []).nextPosition).toBe(0);
  });
});

describe("closesRoom", () => {
  const closed: KnownEvent = { ...sent(4), kind: "room.closed", payload: {} };

  it("is true once the events include room.closed", () => {
    expect(closesRoom([sent(0), closed])).toBe(true);
  });

  it("is false for any other events", () => {
    expect(closesRoom([sent(0), sent(1)])).toBe(false);
  });

  it("marks a replayed log that holds room.closed as closed", () => {
    const log = [
      { position: pos(0), event: sent(0) },
      { position: pos(1), event: closed },
    ];

    expect(replayLog(counter, counter.initialState(room), log).closed).toBe(true);
    expect(replayLog(counter, counter.initialState(room), log.slice(0, 1)).closed).toBe(false);
  });
});

describe("finishesRoom", () => {
  const next: KnownEvent = {
    ...sent(5),
    kind: "room.next",
    payload: { slug: slugOf("Kq7mZp2rTx") },
  };

  const closed: KnownEvent = { ...sent(4), kind: "room.closed", payload: {} };

  it("is true once the host has pointed everyone at the next Room", () => {
    expect(finishesRoom([next])).toBe(true);
  });

  it("is false for the close itself: viewers stay to follow the host", () => {
    expect(finishesRoom([closed])).toBe(false);
  });

  it("marks a replayed log that holds room.next as finished", () => {
    const log = [
      { position: pos(0), event: closed },
      { position: pos(1), event: next },
    ];

    expect(replayLog(counter, counter.initialState(room), log).finished).toBe(true);
    expect(replayLog(counter, counter.initialState(room), log.slice(0, 1)).finished).toBe(false);
  });
});

// `count` entries of `kind` from `start` on, one position each.
function entries(kind: string, start: number, count: number): Array<LogEntry> {
  return Array.from({ length: count }, (_, i) => ({ position: pos(start + i), kind }));
}

// Durable positions run one after another: what a step appends follows the log's newest.
describe("checkAppendOrder", () => {
  it("passes positions that follow the log's newest, one by one", () => {
    expect(checkAppendOrder(4, [pos(5), pos(6), pos(7)])).toBe(true);
    expect(checkAppendOrder(null, [pos(0), pos(1)])).toBe(true);
    expect(checkAppendOrder(4, [])).toBe(true);
  });

  it.each([
    ["a gap after the log", 4, [6]],
    ["a gap inside the step", 4, [5, 7]],
    ["a position the log already holds", 4, [4]],
    ["positions out of order", null, [1, 0]],
  ])("throws on %s", (_, newest, positions) => {
    expect(() => checkAppendOrder(newest, positions.map(pos))).toThrow(InvariantError);
  });
});

describe("prunedPositions", () => {
  it("keeps every event while each kind is within the cap", () => {
    const log = [...entries("royalty.passed", 0, 500), ...entries("chat.message_sent", 500, 500)];

    expect(prunedPositions(log, "royalty")).toEqual([]);
  });

  it("drops a kind's oldest events past the cap and leaves other kinds alone", () => {
    const log = [
      ...entries("royalty.hand_played", 0, 10),
      ...entries("chat.message_sent", 10, EVENT_LOG_CAP + 2),
    ];

    expect(prunedPositions(log, "royalty")).toEqual([10, 11]);
  });

  it("caps each kind on its own, interleaved or not", () => {
    const log = Array.from({ length: 8 }, (_, i) => ({
      position: pos(i),
      kind: i % 2 === 0 ? "royalty.passed" : "chat.message_sent",
    }));

    expect(prunedPositions(log, "royalty", 3)).toEqual([0, 1]);
  });

  it("counts the host's room.* events against the Room's own kind", () => {
    const log = [
      { position: pos(0), kind: "room.member_joined" },
      { position: pos(1), kind: "chat.message_sent" },
      ...entries("royalty.passed", 2, 3),
    ];

    expect(prunedPositions(log, "royalty", 3)).toEqual([0]);
  });

  it("caps a Chat Room's membership and messages together, as one log", () => {
    const log = [
      { position: pos(0), kind: "room.member_joined" },
      ...entries("chat.message_sent", 1, 3),
    ];

    expect(prunedPositions(log, "chat", 3)).toEqual([0]);
  });

  it("never prunes room.closed, so a closed Room stays closed", () => {
    const log = [
      ...entries("royalty.passed", 0, 2),
      { position: pos(2), kind: "room.closed" },
      ...entries("room.member_left", 3, 3),
    ];

    expect(prunedPositions(log, "royalty", 3)).toEqual([0, 1]);
  });

  it("never prunes room.next, so a reconnecting viewer still learns the next Room", () => {
    const log = [
      ...entries("royalty.passed", 0, 2),
      { position: pos(2), kind: "room.closed" },
      { position: pos(3), kind: "room.next" },
      ...entries("room.member_left", 4, 3),
    ];

    expect(prunedPositions(log, "royalty", 3)).toEqual([0, 1]);
  });

  it("reads the log in position order whatever order it arrives in", () => {
    const log = entries("chat.message_sent", 0, 3).toReversed();

    expect(prunedPositions(log, "royalty", 2)).toEqual([0]);
  });
});

// What a host stores for a durable event must decode again at replay: a payload TypeScript
// accepts but the wire schema refuses (a length or range limit) would otherwise be stored and
// silently dropped on the next load. Both hosts store only what these two make.
describe("a durable event that wouldn't decode at replay", () => {
  it("throws the step before anything is stored", () => {
    const initial = counter.initialState(room);

    expect(() =>
      stepRoom(counter, initial, send("x".repeat(2001)), uid("alice"), pos(3), clock),
    ).toThrow(/chat\.message_sent wouldn't decode at replay/);
  });

  it("throws for a host event of a kind that isn't durable", () => {
    const typing = { kind: "chat.typing", payload: { userId: uid("alice") }, durable: true };

    expect(() => serverEvent(typing, pos(3), clock)).toThrow(/chat\.typing isn't a durable kind/);
  });
});
