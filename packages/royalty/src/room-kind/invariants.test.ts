import { afterEach, describe, expect, it } from "vitest";

import {
  InvariantError,
  reportInvariantsTo,
  throwOnInvariants,
} from "@projects/room-protocol/invariant";
import type { InvariantFailure } from "@projects/room-protocol/invariant";
import type { ReducerContext } from "@projects/room-protocol/room-kind";

import { iid, uid } from "../_ids-test-utils";
import { makeIdCounter, makeRoom } from "./_room-test-utils";
import { royaltyReducer } from "./reducer";
import type { RoyaltyIntent, RoyaltyState } from "./reducer";

afterEach(() => {
  throwOnInvariants();
});

function ctx(fromUserId = "system"): ReducerContext {
  return { now: () => 100, nextEventId: makeIdCounter(), fromUserId: uid(fromUserId) };
}

const claim: RoyaltyIntent = { kind: "royalty.claim_seat", payload: {}, intentId: iid("c-1") };

function dealt(): RoyaltyState {
  const state = royaltyReducer.initialState(makeRoom());

  const result = royaltyReducer.handle(
    state,
    { kind: "royalty.bot_tick", payload: { action: "deal", seed: 1234 }, intentId: iid("t-1") },
    ctx(),
  );

  if (!result.ok) {
    throw new Error(result.reason);
  }

  return result.state;
}

// Seat 1 holds a copy of Seat 0's first card in place of its own: 52 cards, 51 distinct.
function withDuplicateCard(state: RoyaltyState): RoyaltyState {
  const game = state.game!;
  const [first, second, third, fourth] = game.players;
  const twice = { ...second, hand: [first.hand[0]!, ...second.hand.slice(1)] };

  return { ...state, game: { ...game, players: [first, twice, third, fourth] } };
}

describe("the Royalty reducer's runtime invariants", () => {
  it("lets a good step through", () => {
    expect(royaltyReducer.handle(dealt(), claim, ctx("bob")).ok).toBe(true);
  });

  it("throws when a step leaves a card twice", () => {
    expect(() => royaltyReducer.handle(withDuplicateCard(dealt()), claim, ctx("bob"))).toThrow(
      /royalty_cards_conserved/,
    );
  });

  it("throws when a step leaves a Player both seated and queued", () => {
    const state = dealt();
    const [, second, third, fourth] = state.occupancy;
    const dave = { kind: "human", userId: uid("dave") } as const;

    const twice = {
      ...state,
      occupancy: [dave, second, third, fourth] as const,
      queue: [uid("dave")],
    };

    expect(() => royaltyReducer.handle(twice, claim, ctx("bob"))).toThrow(InvariantError);
  });

  // Once per load, on the Room as replayed, not on every stored event.
  it("throws when a replayed Room breaks one", () => {
    expect(() => royaltyReducer.rehydrate(withDuplicateCard(dealt()), [])).toThrow(
      /royalty_cards_conserved/,
    );
  });

  // Production: logged, counts only, and the step stands.
  it("reports instead of throwing once the host asks, with no cards in the detail", () => {
    const failures: Array<InvariantFailure> = [];

    reportInvariantsTo((failure) => failures.push(failure));

    expect(royaltyReducer.handle(withDuplicateCard(dealt()), claim, ctx("bob")).ok).toBe(true);
    expect(failures).toEqual([
      {
        name: "royalty_cards_conserved",
        detail: { gameNumber: 1, problem: "52 cards, 51 distinct" },
      },
    ]);
  });
});
