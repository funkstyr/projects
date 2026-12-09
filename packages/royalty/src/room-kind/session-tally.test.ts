import { describe, expect, it } from "vitest";

import { uid } from "../_ids-test-utils";
import type { Occupancy } from "../seat-occupancy";
import { EMPTY_TALLY, summaryFor, tallyGame } from "./session-tally";

const BOT = { kind: "bot", strategy: "hard" } as const;
const human = (userId: string) => ({ kind: "human", userId: uid(userId) }) as const;

const TITLES = { 0: "king", 1: "queen", 2: "third", 3: "joker" } as const;

describe("tallyGame", () => {
  it("gives each seated Player their title and skips bots", () => {
    const occupancy: Occupancy = [human("alice"), BOT, human("bob"), BOT];

    expect(tallyGame(EMPTY_TALLY, occupancy, TITLES)).toEqual({
      games: 1,
      players: [
        { userId: uid("alice"), king: 1, queen: 0, third: 0, joker: 0 },
        { userId: uid("bob"), king: 0, queen: 0, third: 1, joker: 0 },
      ],
    });
  });

  it("adds to a Player's earlier titles, wherever they sit now", () => {
    const first = tallyGame(EMPTY_TALLY, [human("alice"), BOT, BOT, BOT], TITLES);
    const second = tallyGame(first, [BOT, BOT, BOT, human("alice")], TITLES);

    expect(second).toEqual({
      games: 2,
      players: [{ userId: uid("alice"), king: 1, queen: 0, third: 0, joker: 1 }],
    });
  });

  it("counts a Game of bots, with no Player to credit", () => {
    expect(tallyGame(EMPTY_TALLY, [BOT, BOT, BOT, BOT], TITLES)).toEqual({ games: 1, players: [] });
  });
});

describe("summaryFor", () => {
  const tally = {
    games: 3,
    players: [{ userId: uid("alice"), king: 2, queen: 0, third: 0, joker: 1 }],
  };

  it("adds a Player's titles up to their Games played", () => {
    expect(summaryFor(tally, uid("alice"))).toEqual({
      gamesPlayed: 3,
      roleCounts: { king: 2, queen: 0, third: 0, joker: 1 },
    });
  });

  it("is all zeros for someone who finished no Game here, and for an anonymous Spectator", () => {
    const none = { gamesPlayed: 0, roleCounts: { king: 0, queen: 0, third: 0, joker: 0 } };

    expect(summaryFor(tally, uid("bob"))).toEqual(none);
    expect(summaryFor(tally, null)).toEqual(none);
  });
});
