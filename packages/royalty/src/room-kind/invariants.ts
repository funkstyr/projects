// What a Royalty Room's state keeps after every step, checked by the reducer as it runs
// (`checkRoyaltyStep`) and by the property tests: the 52 cards are all somewhere once, the
// table has four Seats, and no Player sits or queues twice. A broken one is a bug in a step;
// `invariant` throws in tests, dev and Previews and logs it in production.
import { invariant } from "@projects/room-protocol/invariant";

import { ALL_SEATS } from "../engine";
import type { Card, Seat } from "../engine";
import { tributeHands } from "../tribute/tribute-bundle";
import type { RoyaltyState } from "./types";

const DECK_SIZE = 52;

const keyOf = (card: Card) => JSON.stringify([card.rank, card.suit]);

// Every Seat's cards right now: the Game's, or the next Game's while a Tribute runs.
export function handsOf(state: RoyaltyState): Record<Seat, ReadonlyArray<Card>> | null {
  if (state.tribute !== null) {
    return tributeHands(state.tribute.bundle);
  }

  if (state.game === null) {
    return null;
  }

  const { players } = state.game;

  return { 0: players[0].hand, 1: players[1].hand, 2: players[2].hand, 3: players[3].hand };
}

// The 52 cards, each once: in a Seat's hand, or played this Game.
export function conservationProblems(state: RoyaltyState): Array<string> {
  const hands = handsOf(state);

  if (hands === null) {
    return [];
  }

  const played =
    state.tribute === null && state.game !== null
      ? state.game.log.flatMap((entry) => (entry.action === "play" ? entry.hand.cards : []))
      : [];

  const keys = [...ALL_SEATS.flatMap((seat) => hands[seat]), ...played].map(keyOf);

  return keys.length === DECK_SIZE && new Set(keys).size === DECK_SIZE
    ? []
    : [`${keys.length} cards, ${new Set(keys).size} distinct`];
}

// Everyone at the table, in a Seat or the queue.
export function playersOf(state: RoyaltyState): Array<string> {
  const seated = state.occupancy.flatMap((slot) => (slot.kind === "human" ? [slot.userId] : []));

  return [...seated, ...state.queue];
}

// Four Seats, and nobody in two places at once.
export function seatingProblems(state: RoyaltyState): Array<string> {
  const players = playersOf(state);

  return [
    ...(state.occupancy.length === ALL_SEATS.length ? [] : [`${state.occupancy.length} Seats`]),
    ...(new Set(players).size === players.length
      ? []
      : [`a Player sits twice: ${players.join(", ")}`]),
  ];
}

// After a step: counts only, never which cards or who, so a production log shows no hand.
export function checkRoyaltyStep(state: RoyaltyState): void {
  const cards = conservationProblems(state);
  const seating = seatingProblems(state);

  invariant(cards.length === 0, "royalty_cards_conserved", {
    gameNumber: state.gameNumber,
    problem: cards[0] ?? null,
  });

  invariant(seating.length === 0, "royalty_seating", {
    gameNumber: state.gameNumber,
    seats: state.occupancy.length,
    queued: state.queue.length,
  });
}
