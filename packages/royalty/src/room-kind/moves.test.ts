import { describe, expect, it } from "vitest";

import { uid } from "../_ids-test-utils";
import { enumerateLegalPlays, gameIsOver } from "../engine";
import { findHumanSeat } from "../seat-occupancy";
import { makeIdCounter } from "./_room-test-utils";
import { RoyaltyTable } from "./_table-harness";
import { botMove, humanMove } from "./moves";

function ctx(fromUserId: string) {
  return { now: () => 1000, nextEventId: makeIdCounter(), fromUserId: uid(fromUserId) };
}

// Bob seated, the first Game dealt.
function dealt(): RoyaltyTable {
  const table = new RoyaltyTable();

  table.claim("bob");
  table.deal(1);

  return table;
}

// Steps until it's Bob's turn.
function bobsTurn(): RoyaltyTable {
  const table = dealt();

  table.stepUntil(({ state }) => state.game?.turn === findHumanSeat(state.occupancy, uid("bob")));

  return table;
}

describe("humanMove", () => {
  it("refuses someone without a Seat", () => {
    expect(humanMove(dealt().state, "pass", ctx("carol"))).toEqual({
      ok: false,
      reason: "not_seated",
    });
  });

  it("refuses a move before any Game is dealt", () => {
    const table = new RoyaltyTable();

    table.claim("bob");

    expect(humanMove(table.state, "pass", ctx("bob"))).toEqual({
      ok: false,
      reason: "no_game_in_progress",
    });
  });

  it("refuses a move out of turn", () => {
    const table = dealt();

    table.stepUntil(({ state }) => state.game?.turn !== findHumanSeat(state.occupancy, uid("bob")));

    expect(humanMove(table.state, "pass", ctx("bob"))).toEqual({
      ok: false,
      reason: "not_your_turn",
    });
  });

  it("refuses cards that make no Hand", () => {
    const table = bobsTurn();
    const seat = findHumanSeat(table.state.occupancy, uid("bob")) ?? 0;
    const hand = table.state.game?.players[seat].hand ?? [];
    // Two cards of different ranks are never a Hand of any type.
    const [first] = hand;
    const other = hand.find((card) => card.rank !== first?.rank);
    const cards = first === undefined || other === undefined ? [] : [first, other];

    expect(cards).toHaveLength(2);
    expect(humanMove(table.state, { cards }, ctx("bob"))).toEqual({
      ok: false,
      reason: "illegal_hand",
    });
  });

  it("refuses a pass on an empty Trick", () => {
    const table = dealt();

    table.stepUntil(
      ({ state }) =>
        state.game?.trick.top === null &&
        state.game.turn === findHumanSeat(state.occupancy, uid("bob")),
    );

    const result = humanMove(table.state, "pass", ctx("bob"));

    expect(result).toEqual({ ok: false, reason: "cannot_pass_lead" });
  });

  it("plays a legal Hand as Bob, from Bob's Seat", () => {
    const table = bobsTurn();
    const game = table.state.game;
    const seat = findHumanSeat(table.state.occupancy, uid("bob")) ?? 0;

    const [hand] =
      game === null ? [] : enumerateLegalPlays(game.players[seat].hand, game.trick.top);

    const result = humanMove(table.state, { cards: [...(hand?.cards ?? [])] }, ctx("bob"));

    expect(result.ok && result.emit).toEqual([
      expect.objectContaining({
        kind: "royalty.hand_played",
        from: "bob",
        payload: expect.objectContaining({ seat }),
      }),
    ]);
  });
});

describe("botMove", () => {
  it("refuses a tick for a Player's Seat", () => {
    const table = dealt();
    const seat = findHumanSeat(table.state.occupancy, uid("bob")) ?? 0;

    expect(botMove(table.state, { action: "pass", seat }, ctx("system"))).toEqual({
      ok: false,
      reason: "not_a_bot_seat",
    });
  });

  it("ends the Game with its titles and the Session tally", () => {
    const table = dealt();

    table.stepUntil(({ state }) => {
      const game = state.game;

      return game?.finishingOrder.length === 2;
    });

    const before = table.events.length;

    table.playOut();

    const ended = table.events.slice(before).find((event) => event.kind === "royalty.game_ended");

    expect(table.state.game !== null && gameIsOver(table.state.game)).toBe(true);
    expect(ended?.payload).toEqual(
      expect.objectContaining({ gameNumber: 1, session: expect.objectContaining({ games: 1 }) }),
    );
  });
});
