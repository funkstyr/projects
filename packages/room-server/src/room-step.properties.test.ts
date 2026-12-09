import {
  array,
  check,
  commands,
  constant,
  constantFrom,
  defaultReportMessage,
  double,
  integer,
  jsonValue,
  modelRun,
  oneof,
  property,
  record,
  string,
  tuple,
} from "fast-check";
import type { Arbitrary, Command as FastCheckCommand } from "fast-check";
import { deepStrictEqual, strictEqual } from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import type { EventEnvelope } from "@projects/room-protocol/envelope";
import { decodeEvent, decodeIntent, isEventKind } from "@projects/room-protocol/kinds";
import { systemOnlyIntent } from "@projects/room-protocol/kinds";
import type { ActorIntent, RoomKindModule, RoomRow } from "@projects/room-protocol/room-kind";
import { decide } from "@projects/royalty/bot";
import { gameIsOver } from "@projects/royalty/engine";
import { royaltyRoomKind } from "@projects/royalty/room";
import { tictactoeRoomKind } from "@projects/tic-tac-toe/room";

import { iid, pos, slugOf, uid } from "./_ids-test-utils";
import { closedRoomRejection } from "./next-room";
import { kindOf, prunedPositions, replayLog, stepRoom } from "./room-step";
import type { LoggedEvent } from "./room-step";

// Random intent sequences through `stepRoom`, as both hosts run it: legal moves,
// refused ones and garbage frames, from every Seat, from spectators and from the
// Room's own driver. Each accepted step's events must survive the wire, positions
// must count up without gaps, a refused intent must change nothing, and the stored
// log must rebuild the live Room.

const HOST = uid("alice");
const USERS = [HOST, "bob", "carol", "dave", "erin", "spectator"];
const PRUNE_CAP = 3;
const RUNS = 60;
const MAX_COMMANDS = 400;

// A value as JSON reads it.
type Json = null | boolean | number | string | Array<Json> | { [key: string]: Json };

function readJson(raw: string): Json {
  // oxlint-disable-next-line typescript/no-unsafe-return -- JSON.parse's result is JSON by construction
  return JSON.parse(raw);
}

// Every field path a value has, arrays' items under `[]`: `payload.hand.cards[].rank`.
function fieldPaths(value: Json, prefix = ""): Array<string> {
  if (Array.isArray(value)) {
    return value.flatMap((item) => fieldPaths(item, `${prefix}[]`));
  }

  if (value instanceof Object) {
    return Object.entries(value).flatMap(([key, field]) => {
      const path = prefix === "" ? key : `${prefix}.${key}`;

      return [path].concat(fieldPaths(field, path));
    });
  }

  return [];
}

// The field paths room-protocol's recorded wire fixtures show, by event kind: every
// shape a client has been sent. An event with a path none of them has carries a field
// no fixture records, so nothing guards its compatibility.
const FIXTURES = fileURLToPath(new URL("../../room-protocol/fixtures/events/", import.meta.url));
const recorded = new Map<string, Set<string>>();

// The envelope's own fields (`replyTo`…) are shared by every kind.
const envelopeFields = new Set<string>();

for (const file of readdirSync(FIXTURES).filter((name) => name.endsWith(".json"))) {
  const kind = file.split(".").slice(0, 2).join(".");
  const paths = recorded.get(kind) ?? new Set<string>();

  for (const path of fieldPaths(readJson(readFileSync(`${FIXTURES}${file}`, "utf8")))) {
    paths.add(path);

    if (path !== "payload" && !path.startsWith("payload.")) {
      envelopeFields.add(path);
    }
  }

  recorded.set(kind, paths);
}

// What's wrong with the event as a client gets it, if anything: it must decode, and
// every field must be one a fixture of its kind records.
function wireProblem(event: EventEnvelope): string | null {
  const raw = JSON.stringify(event);
  const decoded = decodeEvent(raw);

  if (!decoded.ok) {
    return `${event.kind} doesn't decode: ${decoded.error}`;
  }

  const known = recorded.get(event.kind) ?? new Set<string>();

  const unrecorded = fieldPaths(readJson(raw)).filter(
    (path) => !known.has(path) && !envelopeFields.has(path),
  );

  return unrecorded.length === 0
    ? null
    : `${event.kind} has fields no wire fixture records (${[...new Set(unrecorded)].join(", ")}): ${raw}`;
}

type Stored = { position: number; event: EventEnvelope };

// One Room on a host: state, the next position, and the durable log it stores.
class Host<TState> {
  state: TState;
  nextPosition = 0;
  readonly log: Array<Stored> = [];
  readonly module: RoomKindModule<TState>;
  readonly room: RoomRow;
  private ids = 0;
  private now = 0;

  constructor(module: RoomKindModule<TState>) {
    this.module = module;
    this.room = {
      id: "room-1",
      slug: slugOf("aaaaaaaaaa"),
      kind: module.kind,
      name: null,
      createdBy: HOST,
      createdAt: 0,
    };
    this.state = module.reducer.initialState(this.room);
  }

  // A raw frame from a connection: decoded at the wire like the hosts do.
  receive(raw: string, from: string): void {
    const decoded = decodeIntent(raw);

    if (
      !decoded.ok ||
      decoded.value.kind === "room.leave" ||
      systemOnlyIntent[decoded.value.kind]
    ) {
      return;
    }

    this.submit(decoded.value, from);
  }

  submit(intent: ActorIntent, from: string): void {
    if (closedRoomRejection(this.closed(), intent) !== null) {
      return;
    }

    const before = structuredClone(this.state);
    const position = this.nextPosition;
    // One instant per step, as a host's clock reads within one dispatch.
    const now = (this.now += 1000);

    const step = stepRoom(this.module.reducer, this.state, intent, uid(from), pos(position), {
      now: () => now,
      nextEventId: () => `e-${(this.ids += 1)}`,
    });

    if (!step.ok) {
      // A refused intent leaves the Room as it was. (node:assert: these run inside
      // fast-check's commands, outside any test block.)
      deepStrictEqual(this.state, before);

      return;
    }

    let expected = position;

    for (const event of step.events) {
      strictEqual(wireProblem(event), null);
      strictEqual(event.position, expected);

      if (event.durable) {
        this.log.push({ position: expected, event });
        expected += 1;
      }
    }

    strictEqual(step.nextPosition, expected);
    this.state = step.state;
    this.nextPosition = step.nextPosition;
  }

  tick(random: number): void {
    const next = this.module.driver?.next(this.state, {
      random: () => random,
      nextIntentId: () => iid(`d-${(this.ids += 1)}`),
    });

    if (next !== null && next !== undefined) {
      this.submit(next.intent, "system");
    }
  }

  closed(): boolean {
    return this.log.some(({ event }) => event.kind === "room.closed");
  }

  // The stored log as a host reads it back: each row's JSON parsed as a known event.
  stored(rows: ReadonlyArray<Stored> = this.log): Array<LoggedEvent> {
    return rows.map(({ position, event }) => {
      const read = decodeEvent(JSON.stringify(event));

      return { position: pos(position), event: read.ok ? read.value : null };
    });
  }
}

// Events no cap ever prunes.
function pinned(kind: string): boolean {
  return kind === "room.closed" || kind === "room.next";
}

// What a replay and a pruned log must agree with.
function checkLog<TState>(host: Host<TState>): void {
  const { reducer } = host.module;
  const initial = reducer.initialState(host.room);

  // Positions count up from 0 with no gaps.
  expect(host.log.map(({ position }) => position)).toEqual(host.log.map((_, index) => index));

  const replayed = replayLog(reducer, initial, host.stored());

  expect(replayed.state).toEqual(host.state);
  expect(replayed.nextPosition).toBe(host.nextPosition);
  expect(replayed.closed).toBe(host.closed());

  // Pruned at a small cap: each kind's log keeps exactly its newest events, the host's
  // room.* counting with the Room's own kind, and room.closed / room.next always stay.
  const dropped = new Set(
    prunedPositions(
      host.log.map(({ position, event }) => ({ position: pos(position), kind: event.kind })),
      host.room.kind,
      PRUNE_CAP,
    ),
  );

  const kept = host.log.filter(({ position }) => !dropped.has(position));
  const ownerOf = (kind: string) => (kindOf(kind) === "room" ? host.room.kind : kindOf(kind));

  for (const owner of new Set(host.log.map(({ event }) => ownerOf(event.kind)))) {
    const ofOwner = ({ event }: Stored) => !pinned(event.kind) && ownerOf(event.kind) === owner;

    expect(kept.filter(ofOwner)).toEqual(host.log.filter(ofOwner).slice(-PRUNE_CAP));
  }

  expect(kept.filter(({ event }) => pinned(event.kind))).toEqual(
    host.log.filter(({ event }) => pinned(event.kind)),
  );

  const fromPruned = replayLog(reducer, initial, host.stored(kept));

  expect(fromPruned.nextPosition).toBe(host.nextPosition);
  expect(fromPruned.closed).toBe(host.closed());
  expect(fromPruned.finished).toBe(replayed.finished);
}

const user = constantFrom(...USERS);

// What these tests put in an intent's payload; the wire decoder judges it.
type FrameCard = { rank: number | string; suit: string };

type FramePayload = {
  cards?: ReadonlyArray<FrameCard>;
  card?: FrameCard;
  nextSlug?: string;
  cell?: number;
};

const frame = (kind: string, payload: FramePayload) =>
  JSON.stringify({ kind, intentId: iid("i"), payload });

// Frames nobody should send: unknown kinds, wrong payloads, system-only kinds, junk.
const garbage = oneof(
  string(),
  record({
    kind: constantFrom(...Object.keys(systemOnlyIntent), "royalty.cheat", "room"),
    intentId: string(),
    payload: jsonValue(),
  }).map((value) => JSON.stringify(value)),
);

type Command<TState> = FastCheckCommand<object, Host<TState>>;

// A command that runs `apply` and always holds (`check`): the assertions are inside.
function command<TState>(name: string, apply: (host: Host<TState>) => void): Command<TState> {
  return {
    check: () => true,
    run: (_, host) => {
      apply(host);
    },
    toString: () => name,
  };
}

// fast-check's report of the shrunk failing sequence, or null when every run held.
function runRoom<TState>(
  module: RoomKindModule<TState>,
  kindCommands: Arbitrary<Command<TState>>,
): string | null {
  const details = check(
    property(commands([kindCommands], { maxCommands: MAX_COMMANDS, size: "max" }), (sequence) => {
      const host = new Host(module);

      modelRun(() => ({ model: {}, real: host }), sequence);
      checkLog(host);
    }),
    { numRuns: RUNS },
  );

  const report = defaultReportMessage(details);

  return report === undefined ? null : `${report}\n${String(details.errorInstance)}`;
}

type RoyaltyHost = Host<ReturnType<typeof royaltyRoomKind.reducer.initialState>>;

// The seated Player whose turn it is plays as the easy bot would.
function humanTurn(host: RoyaltyHost): void {
  const { game, occupancy } = host.state;

  if (game === null || gameIsOver(game) || host.state.tribute !== null) {
    return;
  }

  const slot = occupancy[game.turn];

  if (slot.kind !== "human") {
    return;
  }

  const move = decide({ phase: "play", strategy: "easy", state: game, seat: game.turn });

  host.receive(
    move.kind === "play"
      ? frame("royalty.play_hand", { cards: [...move.hand.cards] })
      : frame("royalty.pass", {}),
    slot.userId,
  );
}

const card = record({
  rank: constantFrom(3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K", "A", "2"),
  suit: constantFrom("C", "S", "D", "H"),
});

const royaltyCommands = oneof(
  {
    weight: 200,
    arbitrary: double({ min: 0, max: 0.999, noNaN: true }).map((random) =>
      command<RoyaltyHost["state"]>(`tick(${random})`, (host) => host.tick(random)),
    ),
  },
  { weight: 80, arbitrary: constant(command<RoyaltyHost["state"]>("humanTurn", humanTurn)) },
  {
    weight: 4,
    arbitrary: tuple(
      constantFrom("royalty.claim_seat", "royalty.release_seat", "royalty.start", "royalty.pass"),
      user,
    ).map(([kind, from]) =>
      command<RoyaltyHost["state"]>(`${from}: ${kind}`, (host) =>
        host.receive(frame(kind, {}), from),
      ),
    ),
  },
  {
    weight: 1,
    arbitrary: tuple(array(card, { minLength: 1, maxLength: 4 }), user).map(([cards, from]) =>
      command<RoyaltyHost["state"]>(`${from}: play ${JSON.stringify(cards)}`, (host) =>
        host.receive(frame("royalty.play_hand", { cards }), from),
      ),
    ),
  },
  {
    weight: 1,
    arbitrary: tuple(card, user).map(([asked, from]) =>
      command<RoyaltyHost["state"]>(`${from}: ask ${JSON.stringify(asked)}`, (host) =>
        host.receive(frame("royalty.tribute_ask", { card: asked }), from),
      ),
    ),
  },
  {
    weight: 4,
    arbitrary: user.map((from) =>
      command<RoyaltyHost["state"]>(`${from}: claim and start`, (host) => {
        host.receive(frame("royalty.claim_seat", {}), from);
        host.receive(frame("royalty.start", {}), from);
      }),
    ),
  },
  {
    weight: 1,
    arbitrary: constant(
      command<RoyaltyHost["state"]>("alice: close", (host) =>
        host.receive(frame("royalty.close_room", {}), HOST),
      ),
    ),
  },
  {
    weight: 1,
    arbitrary: user.map((from) =>
      command<RoyaltyHost["state"]>(`${from}: play again`, (host) =>
        host.receive(frame("royalty.play_again", { nextSlug: "bbbbbbbbbb" }), from),
      ),
    ),
  },
  {
    weight: 1,
    arbitrary: user.map((from) =>
      command<RoyaltyHost["state"]>(`vacate ${from}`, (host) => {
        const vacate = host.module.vacate?.(uid(from), iid("v"));

        if (vacate !== undefined) {
          host.submit(vacate, "system");
        }
      }),
    ),
  },
  {
    weight: 1,
    arbitrary: tuple(garbage, user).map(([raw, from]) =>
      command<RoyaltyHost["state"]>(`${from}: ${raw}`, (host) => host.receive(raw, from)),
    ),
  },
);

type TicTacToeState = ReturnType<typeof tictactoeRoomKind.reducer.initialState>;

const tictactoeCommands = oneof(
  {
    weight: 6,
    arbitrary: tuple(integer({ min: 0, max: 8 }), user).map(([cell, from]) =>
      command<TicTacToeState>(`${from}: move ${cell}`, (host) =>
        host.receive(frame("tictactoe.move", { cell }), from),
      ),
    ),
  },
  {
    weight: 1,
    arbitrary: user.map((from) =>
      command<TicTacToeState>(`${from}: rematch`, (host) =>
        host.receive(frame("tictactoe.rematch", {}), from),
      ),
    ),
  },
  {
    weight: 1,
    arbitrary: tuple(garbage, user).map(([raw, from]) =>
      command<TicTacToeState>(`${from}: ${raw}`, (host) => host.receive(raw, from)),
    ),
  },
);

describe("a Room's steps, for random intent sequences", () => {
  it("Royalty: events survive the wire, positions count up, refusals change nothing, the log rebuilds the Room", () => {
    expect(runRoom(royaltyRoomKind, royaltyCommands)).toBeNull();
  });

  it("tic-tac-toe: the same", () => {
    expect(runRoom(tictactoeRoomKind, tictactoeCommands)).toBeNull();
  });

  it("the wire check names a field no fixture records", () => {
    const event: EventEnvelope = {
      kind: "tictactoe.moved",
      payload: { side: "X", cell: 4, extra: true },
      id: "e",
      ts: 0,
      position: pos(0),
      from: "alice",
      durable: true,
    };

    expect(isEventKind(event.kind)).toBe(true);
    expect(wireProblem(event)).toMatch(/fields no wire fixture records \(payload\.extra\)/);
  });
});
