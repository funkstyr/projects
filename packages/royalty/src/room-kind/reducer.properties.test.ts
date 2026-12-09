import {
  assert,
  commands,
  constant,
  constantFrom,
  integer,
  modelRun,
  oneof,
  property,
  record,
} from "fast-check";
import type { Arbitrary, Command as FastCheckCommand } from "fast-check";
import { describe, expect, it } from "vitest";

import { slugOf, uid } from "../_ids-test-utils";
import { ALL_SEATS, gameIsOver } from "../engine";
import type { Card, GameState, Seat, Title } from "../engine";
import { tributeHands } from "../tribute/tribute-bundle";
import { RoyaltyTable } from "./_table-harness";
import { royaltyReducer } from "./reducer";
import { royaltyTable } from "./table";
import type { RoyaltyEvent, RoyaltyState } from "./types";

// Random Sessions of a Royalty Room: Players claim, release and queue, Games are dealt and
// played out by bots and by Players, Tributes run between them, and garbage asks arrive.
// After every step: the 52 cards are all somewhere once, every Table and event a client
// gets hides what it must, a hit Tribute ask lands with the right title, the Session tally
// counts each finished Game once per Player, and a deal never adds or drops a Player.
// After every run: any tail of the stored log replays to the live Game or to none.

const HOST = uid("alice");
const USERS = [HOST, "bob", "carol", "dave", "erin", "fay"];
const RUNS = 40;
const MAX_COMMANDS = 120;

const ROOM = {
  id: "room-1",
  slug: slugOf("slug1"),
  kind: "royalty",
  name: null,
  createdBy: HOST,
  createdAt: 0,
} as const;

// One run: the Room, and what the test has seen of it so far.
type Run = {
  table: RoyaltyTable;
  seen: number;
  lastTitles: Readonly<Record<Seat, Title>> | null;
  games: number;
  titlesOf: Map<string, number>;
};

// One card, as both a hand and a Table's JSON name it.
const keyOf = (card: Card) => JSON.stringify([card.rank, card.suit]);

// Every Seat's cards right now: the Game's, or the next Game's while a Tribute runs.
function handsOf(state: RoyaltyState): Record<Seat, ReadonlyArray<Card>> | null {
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
function conservationProblems(state: RoyaltyState): Array<string> {
  const hands = handsOf(state);

  if (hands === null) {
    return [];
  }

  const played =
    state.tribute === null && state.game !== null
      ? state.game.log.flatMap((entry) => (entry.action === "play" ? entry.hand.cards : []))
      : [];

  const keys = [...ALL_SEATS.flatMap((seat) => hands[seat]), ...played].map(keyOf);

  return keys.length === 52 && new Set(keys).size === 52
    ? []
    : [`${keys.length} cards, ${new Set(keys).size} distinct`];
}

// A plain value a Table is built from: the shape `cardsIn` walks.
type Plain =
  | undefined
  | null
  | boolean
  | number
  | string
  | ReadonlyArray<Plain>
  | { readonly [key: string]: Plain };

// Every card a value holds, at any depth, so a new field can't leak one unnoticed.
function cardsIn(value: Plain): Array<string> {
  if (Array.isArray(value)) {
    return value.flatMap(cardsIn);
  }

  if (value instanceof Object) {
    const fields = Object.entries(value);
    const rank = fields.find(([key]) => key === "rank")?.[1];
    const suit = fields.find(([key]) => key === "suit")?.[1];
    const own = rank === undefined || suit === undefined ? [] : [JSON.stringify([rank, suit])];

    return [...own, ...fields.flatMap(([, field]) => cardsIn(field))];
  }

  return [];
}

// No viewer's Table shows a card in another Seat's hand. Tribute asks are public, hit or
// miss, so they're left out.
function redactionProblems(state: RoyaltyState): Array<string> {
  const hands = handsOf(state);

  if (hands === null) {
    return [];
  }

  return [...USERS, null].flatMap((viewer) => {
    const table = royaltyTable(state, viewer === null ? null : uid(viewer));

    const shown = new Set(
      cardsIn(
        // Tribute asks are public, hit or miss.
        {
          ...table,
          tribute: table.tribute ? { ...table.tribute, previousAttempts: [] } : null,
        },
      ),
    );

    const hidden = ALL_SEATS.filter((seat) => seat !== table.mySeat).flatMap((seat) =>
      hands[seat].map(keyOf),
    );

    return hidden
      .filter((key) => shown.has(key))
      .map((key) => `${String(viewer)} sees ${key} in another Seat's hand`);
  });
}

// Each emitted event as a client gets it: no deal seed, no returned Tribute cards.
function eventProblems(run: Run, events: ReadonlyArray<RoyaltyEvent>): Array<string> {
  return events.flatMap((event): Array<string> => {
    const wire = royaltyReducer.redact?.(event) ?? event;
    const payload = wire.payload instanceof Object ? Object.keys(wire.payload) : [];
    const problems: Array<string> = [];

    if (payload.includes("seed")) {
      problems.push(`${event.kind} carries its seed`);
    }

    if (event.kind === "royalty.tribute_returned" && payload.includes("cards")) {
      problems.push("tribute_returned carries the returned cards");
    }

    if (event.kind === "royalty.game_ended") {
      run.lastTitles = event.payload.titles;
      run.games += 1;

      for (const slot of run.table.state.occupancy) {
        if (slot.kind === "human") {
          run.titlesOf.set(slot.userId, (run.titlesOf.get(slot.userId) ?? 0) + 1);
        }
      }
    }

    if (event.kind === "royalty.tribute_hit") {
      problems.push(...hitProblems(run, event.payload));
    }

    return problems;
  });
}

type Attempt = { role: "king" | "queen"; seat: Seat; card: Card };

// The King (or Queen) of the last Game asks, and a hit card is in their hand.
function hitProblems(run: Run, { role, seat, card }: Attempt): Array<string> {
  const title = run.lastTitles?.[seat];

  const problems =
    title === role ? [] : [`a ${role} ask came from Seat ${seat}, the ${String(title)}`];

  const { tribute } = run.table.state;

  if (
    tribute !== null &&
    !tributeHands(tribute.bundle)[seat].some((c) => keyOf(c) === keyOf(card))
  ) {
    problems.push(`Seat ${seat} hit ${keyOf(card)} but doesn't hold it`);
  }

  return problems;
}

// What the Session tally says each Player finished, against what the test counted.
function tallyProblems(run: Run): Array<string> {
  const { session } = run.table.state;

  const problems =
    session.games === run.games ? [] : [`tally says ${session.games} Games, not ${run.games}`];

  // Every Player either side counts, so one the tally never credits shows up too.
  const tallied = new Map(
    session.players.map((p) => [p.userId, p.king + p.queen + p.third + p.joker]),
  );

  for (const userId of new Set([...tallied.keys(), ...run.titlesOf.keys()])) {
    const has = tallied.get(uid(userId)) ?? 0;
    const expected = run.titlesOf.get(userId) ?? 0;

    if (has !== expected) {
      problems.push(`${userId} has ${has} titles, not ${expected}`);
    }
  }

  return problems;
}

// Everyone at the table, in a Seat or the queue.
function playersOf(state: RoyaltyState): Array<string> {
  const seated = state.occupancy.flatMap((slot) => (slot.kind === "human" ? [slot.userId] : []));

  return [...seated, ...state.queue];
}

function seatingProblems(state: RoyaltyState): Array<string> {
  const players = playersOf(state);

  return new Set(players).size === players.length
    ? []
    : [`a Player sits twice: ${players.join(", ")}`];
}

// Runs one step and checks everything the step can break.
function step(run: Run, act: (table: RoyaltyTable) => void): void {
  act(run.table);

  const fresh = run.table.events.slice(run.seen);

  run.seen = run.table.events.length;

  expect([
    ...eventProblems(run, fresh),
    ...conservationProblems(run.table.state),
    ...redactionProblems(run.table.state),
    ...tallyProblems(run),
    ...seatingProblems(run.table.state),
  ]).toEqual([]);
}

function inPlay(state: RoyaltyState): boolean {
  return state.tribute !== null || (state.game !== null && !gameIsOver(state.game));
}

// A deal keeps everyone: Players only change places (queue in, Joker out).
function deal(seed: number): (table: RoyaltyTable) => void {
  return (table) => {
    const before = playersOf(table.state).toSorted();

    table.send({ kind: "royalty.bot_tick", payload: { action: "deal", seed } });
    expect(playersOf(table.state).toSorted()).toEqual(before);
  };
}

type Command = FastCheckCommand<object, Run>;

function command(name: string, act: (table: RoyaltyTable) => void): Command {
  return {
    check: () => true,
    run: (_, run) => {
      step(run, act);
    },
    toString: () => name,
  };
}

const user = constantFrom(...USERS);
const rank = constantFrom<Card["rank"]>(3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K", "A", "2");
const suit = constantFrom<Card["suit"]>("C", "S", "D", "H");

const roomCommands: Arbitrary<Command> = oneof(
  {
    weight: 3,
    arbitrary: user.map((from) =>
      command(`${from}: claim`, (table) =>
        table.send({ kind: "royalty.claim_seat", payload: {} }, from),
      ),
    ),
  },
  {
    weight: 1,
    arbitrary: user.map((from) =>
      command(`${from}: release`, (table) =>
        table.send({ kind: "royalty.release_seat", payload: {} }, from),
      ),
    ),
  },
  {
    weight: 3,
    arbitrary: integer({ min: 0, max: 2 ** 31 - 1 }).map((seed) =>
      command(`deal ${seed}`, deal(seed)),
    ),
  },
  {
    weight: 6,
    arbitrary: constant(
      command("step", (table) => {
        if (inPlay(table.state)) {
          table.step();
        }
      }),
    ),
  },
  {
    weight: 4,
    arbitrary: constant(
      command("play out", (table) => {
        if (inPlay(table.state)) {
          table.playOut();
        }
      }),
    ),
  },
  {
    weight: 1,
    arbitrary: record({ from: user, rank, suit }).map(({ from, rank: r, suit: s }) =>
      command(`${from}: ask ${String(r)}${s}`, (table) =>
        table.send({ kind: "royalty.tribute_ask", payload: { card: { rank: r, suit: s } } }, from),
      ),
    ),
  },
);

// A Game as text, its Set of passed Seats included (JSON would drop it to `{}`).
function comparable(game: GameState | null): string {
  return JSON.stringify(
    game && {
      ...game,
      trick: {
        ...game.trick,
        passedThisTrick: [...game.trick.passedThisTrick].toSorted((a, b) => a - b),
      },
    },
  );
}

// Replays tails of the stored log. The whole log rebuilds the live Game exactly; a later tail
// rebuilds it or none. A tail that starts after a Tribute's start must not deal that Game plain
// from its seed.
function replayProblems(table: RoyaltyTable): Array<string> {
  const log = table.durableEvents();
  const live = table.state.game;

  return log.flatMap((event, start) => {
    if (
      start % 5 !== 0 &&
      event.kind !== "royalty.game_started" &&
      event.kind !== "royalty.tribute_started"
    ) {
      return [];
    }

    const { game } = royaltyReducer.rehydrate(royaltyReducer.initialState(ROOM), log.slice(start));

    const matches = comparable(game) === comparable(live);

    return matches || (game === null && start > 0)
      ? []
      : [`the log from ${start} (${event.kind}) replays to another Game`];
  });
}

describe("a Royalty Room over random Sessions", () => {
  // oxlint-disable-next-line local/no-test-timeout-override -- fast-check plays whole Games through the reducer in every run: a work budget, not a flake fix
  it("keeps its cards, secrets, Tribute, tally, seating and log right", () => {
    assert(
      property(commands([roomCommands], { maxCommands: MAX_COMMANDS, size: "max" }), (sequence) => {
        const run: Run = {
          table: new RoyaltyTable(),
          seen: 0,
          lastTitles: null,
          games: 0,
          titlesOf: new Map(),
        };

        modelRun(() => ({ model: {}, real: run }), sequence);
        expect(replayProblems(run.table)).toEqual([]);
      }),
      { numRuns: RUNS },
    );
    // About a second alone; the full gate runs every package at once.
  }, 30_000);
});
