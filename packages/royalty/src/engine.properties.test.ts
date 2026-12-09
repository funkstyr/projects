import {
  array,
  assert,
  boolean,
  constantFrom,
  double,
  integer,
  property,
  record,
  tuple,
} from "fast-check";
import { describe, expect, it } from "vitest";

import { decide } from "./bot";
import {
  ALL_SEATS,
  applyPlay,
  beats,
  classifyHand,
  dealGame,
  enumerateLegalPlays,
  gameIsOver,
} from "./engine";
import type { Action, Card, GameState, Hand, HandType, Rank, Seat, Suit } from "./engine";

// Whole Games played by bots, random legal players and garbage input, each move checked
// against the rules. fast-check picks the deal, who sits where and every random choice,
// so a failure shrinks to a short Game with few choices.

const HAND_TYPES: ReadonlyArray<HandType> = [
  "single",
  "pair",
  "triple",
  "bomb",
  "straight",
  "doubles-straight",
];

const MAX_MOVES = 1000;
const GAMES = 60;

type Player = "easy" | "hard" | "random";

// Draws from a fixed list of choices, then 0.5 once they run out: the list is what
// fast-check shrinks.
function chooser(choices: ReadonlyArray<number>): () => number {
  let next = 0;

  return () => choices[next++] ?? 0.5;
}

function pick<T>(items: ReadonlyArray<T>, random: () => number): T {
  const item = items[Math.floor(random() * items.length)];

  if (item === undefined) {
    throw new Error("pick from an empty list");
  }

  return item;
}

function randomLegal(state: GameState, seat: Seat, random: () => number): Action {
  const plays = enumerateLegalPlays(state.players[seat].hand, state.trick.top);
  const canPass = state.trick.top !== null;

  if (plays.length === 0 || (canPass && random() < 0.25)) {
    return { kind: "pass" };
  }

  return { kind: "play", hand: pick(plays, random) };
}

function choose(player: Player, state: GameState, seat: Seat, random: () => number): Action {
  if (player === "random") {
    return randomLegal(state, seat, random);
  }

  const move = decide({ phase: "play", strategy: player, state, seat });

  if (move.kind !== "play" && move.kind !== "pass") {
    throw new Error(`bot chose ${move.kind} during play`);
  }

  return move;
}

const cardKey = (card: Card) => `${String(card.rank)}${card.suit}`;

// Each Seat's cards plus every card played so far is the whole deck, once.
function deckProblems(state: GameState): Array<string> {
  const held = ALL_SEATS.flatMap((seat) => state.players[seat].hand);
  const played = state.log.flatMap((entry) => (entry.action === "play" ? entry.hand.cards : []));
  const keys = [...held, ...played].map(cardKey);

  return keys.length === 52 && new Set(keys).size === 52
    ? []
    : [`${keys.length} cards, ${new Set(keys).size} distinct`];
}

// Every rule a just-accepted move broke, in words; empty when it was legal.
function ruleBreaks(before: GameState, seat: Seat, after: GameState): Array<string> {
  const entry = after.log.at(-1);
  const breaks: Array<string> = [];

  if (entry?.seat !== seat || before.turn !== seat) {
    breaks.push("moved out of turn");
  }

  if (before.players[seat].finishedAt !== null || before.trick.passedThisTrick.has(seat)) {
    breaks.push("moved after going out or passing this Trick");
  }

  if (entry?.action !== "play") {
    return before.trick.top === null ? [...breaks, "passed on an empty Trick"] : breaks;
  }

  if (classifyHand(entry.hand.cards)?.type !== entry.hand.type) {
    breaks.push(`cards aren't a ${entry.hand.type}`);
  }

  const held = (card: Card) =>
    before.players[seat].hand.some((c) => c.rank === card.rank && c.suit === card.suit);

  if (!entry.hand.cards.every(held)) {
    breaks.push("played a card it didn't hold");
  }

  if (before.trick.top !== null && !beats(entry.hand, before.trick.top)) {
    breaks.push("didn't beat the top Hand");
  }

  return breaks;
}

// A move by any Seat but the one to play is refused, play or pass.
function outOfTurnAccepted(state: GameState): Array<string> {
  return ALL_SEATS.filter((seat) => seat !== state.turn).flatMap((seat) => {
    const [play] = enumerateLegalPlays(state.players[seat].hand, null);
    const moves: Array<Action> = [{ kind: "pass" }];

    if (play !== undefined) {
      moves.push({ kind: "play", hand: play });
    }

    return moves.flatMap((move) =>
      applyPlay(state, seat, move) === state
        ? []
        : [`Seat ${seat} could ${move.kind} on Seat ${state.turn}'s turn`],
    );
  });
}

// The first Seat still in, clockwise from `from` (itself first).
function stillInFrom(state: GameState, from: Seat): Seat | null {
  for (let step = 0; step < 4; step++) {
    const seat = ALL_SEATS[(from + step) % 4];

    if (seat !== undefined && state.players[seat].finishedAt === null) {
      return seat;
    }
  }

  return null;
}

// A Trick closes once every other Seat still in has passed on its top Hand, and its winner
// leads the next (or, gone out, the next Seat still in clockwise).
function trickProblems(before: GameState, seat: Seat, after: GameState): Array<string> {
  const top = before.trick.top;
  const winner = before.trick.lastPlayer;

  if (top === null || winner === null || after.log.at(-1)?.action !== "pass" || gameIsOver(after)) {
    return [];
  }

  const passed = new Set([...before.trick.passedThisTrick, seat]);

  const allPassed = ALL_SEATS.every(
    (other) => other === winner || after.players[other].finishedAt !== null || passed.has(other),
  );

  const closed = after.trick.top === null;

  if (closed !== allPassed) {
    return [closed ? "Trick closed before everyone passed" : "Trick stayed open after every pass"];
  }

  const lead = stillInFrom(after, winner);

  return closed && after.turn !== lead
    ? [`Seat ${after.turn} leads, not the Trick's winner's turn (${String(lead)})`]
    : [];
}

function playGame(seed: number, players: ReadonlyArray<Player>, random: () => number): GameState {
  let state = dealGame(seed, "three-of-clubs-holder");

  for (let move = 0; move < MAX_MOVES && !gameIsOver(state); move++) {
    const seat = state.turn;
    const next = applyPlay(state, seat, choose(players[seat] ?? "easy", state, seat, random));

    expect(next, `Seat ${seat}'s chosen move was refused`).not.toBe(state);
    expect([
      ...ruleBreaks(state, seat, next),
      ...deckProblems(next),
      ...outOfTurnAccepted(state),
      ...trickProblems(state, seat, next),
    ]).toEqual([]);
    expect(gameIsOver(next) || next.players[next.turn].finishedAt === null).toBe(true);

    state = next;
  }

  return state;
}

const player = constantFrom<Player>("easy", "hard", "random");
const rank = constantFrom<Rank>(3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K", "A", "2");
const suit = constantFrom<Suit>("C", "S", "D", "H");

// Any cards at all: repeats and any order included.
const looseCards = array(record({ rank, suit }), { minLength: 1, maxLength: 6 });

// Where a garbage hand's cards come from: anywhere, a run of the Seat's own hand, or picks
// from it (repeats and any order), so a held card played twice is tried too.
type Source = "loose" | "held" | "picked";

const picks = array(integer({ min: 0, max: 12 }), { minLength: 1, maxLength: 6 });

function heldPicks(hand: ReadonlyArray<Card>, indexes: ReadonlyArray<number>): Array<Card> {
  return indexes.flatMap((index) => {
    const card = hand[index % hand.length];

    return card === undefined ? [] : [card];
  });
}

const choices = array(double({ min: 0, max: 1, maxExcluded: true, noNaN: true }), {
  maxLength: 300,
});

describe("whole Games", () => {
  // oxlint-disable-next-line local/no-test-timeout-override -- fast-check plays whole Games in every run: a work budget, not a flake fix
  it("finish with legal moves only: turns owned, the deck whole, Tricks led by their winner", () => {
    assert(
      property(
        integer({ min: 0, max: 2 ** 31 - 1 }),
        tuple(player, player, player, player),
        choices,
        (seed, players, random) => {
          const end = playGame(seed, players, chooser(random));

          expect(gameIsOver(end)).toBe(true);
          expect(new Set(end.finishingOrder).size).toBe(3);
        },
      ),
      { numRuns: GAMES },
    );
  }, 30_000);
});

describe("applyPlay refuses what the rules don't allow", () => {
  it("a random hand with a random declared type is only accepted when it is legal", () => {
    assert(
      property(
        integer({ min: 0, max: 2 ** 31 - 1 }),
        boolean(),
        constantFrom(...HAND_TYPES),
        constantFrom<Source>("loose", "held", "picked"),
        looseCards,
        picks,
        choices,
        (seed, openTrick, type, source, loose, indexes, random) => {
          let state = dealGame(seed, "three-of-clubs-holder");

          // Open a Trick half the time, so beating a top Hand is exercised too.
          if (openTrick) {
            state = applyPlay(
              state,
              state.turn,
              randomLegal(state, state.turn, () => 0.9),
            );
          }

          const seat = state.turn;
          const draw = chooser(random);
          const { hand } = state.players[seat];

          const cards = {
            loose,
            held: hand.filter(() => draw() < 0.2),
            picked: heldPicks(hand, indexes),
          }[source];

          const next = applyPlay(state, seat, { kind: "play", hand: { type, cards } });

          // Refused is always fine; accepted must be legal.
          expect(
            next === state ? [] : [...ruleBreaks(state, seat, next), ...deckProblems(next)],
          ).toEqual([]);
        },
      ),
      { numRuns: 500 },
    );
  });

  it("refuses a hand whose declared type doesn't match its cards", () => {
    const state = dealGame(1, "three-of-clubs-holder");
    const [first] = state.players[state.turn].hand;

    if (first === undefined) {
      throw new Error("empty hand");
    }

    expect(
      applyPlay(state, state.turn, { kind: "play", hand: { type: "bomb", cards: [first] } }),
    ).toBe(state);
  });

  it("refuses a hand that repeats one card", () => {
    const state = dealGame(1, "three-of-clubs-holder");
    const [first] = state.players[state.turn].hand;

    if (first === undefined) {
      throw new Error("empty hand");
    }

    const doubled: Hand = { type: "pair", cards: [first, { ...first }] };

    expect(applyPlay(state, state.turn, { kind: "play", hand: doubled })).toBe(state);
  });

  it("refuses a move from a Seat whose turn it isn't", () => {
    const state = dealGame(3, "three-of-clubs-holder");
    const other = ALL_SEATS.find((seat) => seat !== state.turn) ?? 0;
    const [first] = state.players[other].hand;

    if (first === undefined) {
      throw new Error("empty hand");
    }

    expect(
      applyPlay(state, other, { kind: "play", hand: { type: "single", cards: [first] } }),
    ).toBe(state);
  });
});
