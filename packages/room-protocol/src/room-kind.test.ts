import { describe, expect, expectTypeOf, it } from "vitest";

import { eraseState, isRoomKind, ROOM_KINDS } from "./room-kind";
import type {
  ActorIntent,
  KindReducer,
  RoomDriver,
  RoomKindModule,
  RoomReducer,
  RoomSignal,
} from "./room-kind";

describe("isRoomKind", () => {
  it("accepts every Room kind", () => {
    expect(ROOM_KINDS.every((kind) => isRoomKind(kind))).toBe(true);
  });

  it("refuses anything else", () => {
    expect(isRoomKind("poker")).toBe(false);
    expect(isRoomKind("")).toBe(false);
  });
});

describe("RoomSignal", () => {
  it("narrows to the shared game lifecycle by kind, past any kind's own signals", () => {
    const signals: Array<RoomSignal> = [
      { kind: "game_finished", outcome: "draw", moves: 9, durationMs: 1000 },
      { kind: "royalty.move" },
    ];

    const outcomes = signals.flatMap((signal) =>
      signal.kind === "game_finished" ? [signal.outcome] : [],
    );

    expect(outcomes).toEqual(["draw"]);
  });
});

// Two kinds' states, as a host must never mix them.
type Board = { cells: Array<string> };

type Hand = { cards: Array<number> };

const boardReducer: KindReducer<Board> = {
  kind: "tictactoe",
  initialState: () => ({ cells: [] }),
  rehydrate: (state) => state,
  handle: (state) => ({ ok: true, state, emit: [] }),
};

const boardKind: RoomKindModule<Board> = {
  kind: "tictactoe",
  reducer: boardReducer,
  hasOpenSeat: (state) => state.cells.length < 9,
};

describe("RoomKindModule's state", () => {
  it("is checked both ways: a module for one state isn't one for another", () => {
    expectTypeOf<RoomKindModule<Board>>().toExtend<RoomKindModule<Board>>();
    expectTypeOf<RoomKindModule<Board>>().not.toExtend<RoomKindModule<Hand>>();
    expectTypeOf<KindReducer<Board>>().not.toExtend<KindReducer<Hand>>();
    expectTypeOf<RoomDriver<Board, ActorIntent>>().not.toExtend<RoomDriver<Hand, ActorIntent>>();
  });

  it("isn't forgotten by assignment: only eraseState holds a module at unknown state", () => {
    expectTypeOf<RoomKindModule<Board>>().not.toExtend<RoomKindModule>();
    expectTypeOf(eraseState(boardKind)).toEqualTypeOf<RoomKindModule>();
    expect(eraseState(boardKind)).toBe(boardKind);
  });

  it("takes every intent a host hands it: a reducer for fewer kinds isn't a KindReducer", () => {
    type ChatOnly = Extract<ActorIntent, { kind: `chat.${string}` }>;

    expectTypeOf<RoomReducer<ChatOnly, never, Board>>().not.toExtend<KindReducer<Board>>();
  });
});
