import type { Attributes, Meter } from "@opentelemetry/api";

import type { EventEnvelope, IntentEnvelope } from "./envelope";
import type { IntentId, RoomSlug, UserId } from "./ids";
import type { KnownEvent, KnownIntent } from "./kinds";
import type { RejectionReason } from "./rejections";

// The contract between a Room kind and the hosts that run it (the Bun
// RoomActor and the rooms-worker's Durable Object). A kind is a
// `RoomKindModule`: its reducer plus the few rules a host needs from it.
// Types only (and the kind list): no host or game code lives here, so game
// packages can implement it without depending on a host.

// Every Room kind. The kind is also the protocol version (ADR-0007): an
// incompatible change becomes a new kind. The db schema and the create-Room
// API take their kind type from here.
export const ROOM_KINDS = ["chat", "royalty", "tictactoe"] as const;

export type RoomKind = (typeof ROOM_KINDS)[number];

// The kinds a game package supplies: every Room kind but chat, room-server's own.
export type GameRoomKind = Exclude<RoomKind, "chat">;

export function isRoomKind(value: string): value is RoomKind {
  return ROOM_KINDS.some((kind) => kind === value);
}

// What a kind is told about its Room when it starts one. No slug: the
// rooms-worker doesn't always know it (Rooms founded before it was stored),
// and no kind needs it.
export type RoomFacts = {
  id: string;
  kind: RoomKind;
  name: string | null;
  createdBy: UserId;
  createdAt: number;
};

// A Room as the Bun host loads it from the `room` table.
export type RoomRow = RoomFacts & { slug: RoomSlug };

export type ReducerContext = {
  now: () => number;
  nextEventId: () => string;
  fromUserId: UserId;
};

// Game lifecycle a kind reports so the Room can count games without knowing
// the rules. `outcome` must come from a small fixed set (it becomes a metric
// label), e.g. "x_won" | "o_won" | "draw" for tic-tac-toe.
export type GameSignal =
  | { kind: "game_started" }
  | { kind: "game_finished"; outcome: string; moves: number; durationMs: number };

// A kind's own analytics signal, namespaced by its kind (`royalty.move`).
// Hosts pass it to the kind's `metrics` hook and to any signal sink; only
// code that knows the kind looks inside.
export type KindSignal = { readonly kind: `${string}.${string}` };

export type RoomSignal = GameSignal | KindSignal;

// A refusal names one of the reasons in `rejections.ts`; a kind may narrow
// `TReason` to its own (`RoomRejection<"royalty">`).
export type ReducerResult<TState, TEvent, TReason extends RejectionReason = RejectionReason> =
  | { ok: true; state: TState; emit: Array<TEvent>; signals?: Array<RoomSignal> }
  | { ok: false; reason: TReason };

// A kind's per-recipient view of its state (e.g. the Royalty Table), which
// the host wraps in a transient event and sends on attach and after every
// state change. `viewerUserId` is null for an anonymous Spectator.
export type RoomView = { kind: string; payload: unknown };

export type RoomReducer<TIntent extends IntentEnvelope, TEvent extends EventEnvelope, TState> = {
  readonly kind: RoomKind;
  readonly initialState: (room: RoomFacts) => TState;
  // Durable events arrive validated against the protocol, oldest first.
  readonly rehydrate: (state: TState, durableEvents: ReadonlyArray<KnownEvent>) => TState;
  readonly handle: (
    state: TState,
    intent: TIntent,
    ctx: ReducerContext,
  ) => ReducerResult<TState, TEvent>;
  readonly view?: (state: TState, viewerUserId: UserId | null) => RoomView | null;
  // Strips server-only fields from an event before any client sees it, or
  // returns null to send it nobody (an event it can't read: fail closed).
  // The persisted copy keeps everything, so rehydration still has it.
  readonly redact?: (event: EventEnvelope) => EventEnvelope | null;
};

export type DriverContext = { random: () => number; nextIntentId: () => IntentId };

export type DriverTick<TIntent> = { delayMs: number; intent: TIntent };

// Decides the next synthetic intent a Room should feed itself (e.g. a bot's
// move) and how long to wait first. Pure: the host owns the timer.
export type RoomDriver<TState, TIntent> = {
  readonly next: (state: TState, ctx: DriverContext) => DriverTick<TIntent> | null;
};

// Every intent a host hands to a reducer. `room.leave` is the host's own.
export type ActorIntent = Exclude<KnownIntent, { kind: "room.leave" }>;

// A kind's reducer typed only at the envelope level, as the hosts hold it.
export type KindReducer<TState> = RoomReducer<ActorIntent, EventEnvelope, TState>;

// How full a table with Seats is, as the Lobby shows it: human Seats out of
// four, and Players queued behind them. Counts only, never who.
export type SeatFill = { humanSeats: number; queued: number };

// A Player holding a Seat, and the Seat's name at the table ("North").
export type SeatHolder = { userId: UserId; seat: number; name: string };

// A per-Member budget shared by a set of intents: together they may be sent
// `count` times in any rolling `windowMs`; past it, each is refused with
// `reason`, which also names the budget. Only a connection's intents count:
// a Room's own (bot ticks, vacates) never do.
export type RateLimit = {
  readonly intentKinds: ReadonlyArray<ActorIntent["kind"]>;
  readonly count: number;
  readonly windowMs: number;
  readonly reason: RejectionReason;
};

// Per-Member throttles a host applies around the reducer, so the reducer
// stays pure.
export type IntentPolicy = {
  // Send budgets (chat messages; Royalty's game actions and tribute). An
  // intent belongs to at most one.
  readonly rateLimits?: ReadonlyArray<RateLimit>;
  // A transient event broadcast at most once per `ms` per sender (chat
  // typing); the extras are dropped silently.
  readonly debounced?: { eventKind: string; ms: number };
};

// Records a kind's own signals as metrics, labelled with `labels` (the
// Room kind).
export type KindMetrics = (signal: KindSignal, labels: Attributes) => void;

// One module per game kind: what each host (the Bun server, the rooms-worker)
// registers, typed with `satisfies GameRoomKinds`, so a kind added to
// `ROOM_KINDS` fails tsc at both until each hosts it. Each is held with its
// state forgotten (`eraseState`).
export type GameRoomKinds = { readonly [K in GameRoomKind]: RoomKindModule };

// One Room kind, as both hosts run it. Only `kind` and `reducer` are
// required; the rest are rules some kinds have. Every member is a property,
// not a method (lint: `method-signature-style`), so tsc checks the state each
// takes contravariantly: a module for one kind's state doesn't pass where
// another's is required.
export type RoomKindModule<TState = unknown> = {
  readonly kind: RoomKind;
  readonly reducer: KindReducer<TState>;
  // Feeds the Room synthetic intents (Royalty's bots) while anyone is
  // connected.
  readonly driver?: RoomDriver<TState, ActorIntent>;
  // How many Members the Room admits (Bun host); past it, signed-in Users
  // attach as Spectators. Defaults to `ROOM_MEMBER_CAP`.
  readonly memberCap?: number;
  // For kinds with Seats: the system intent that frees a Player gone past
  // `VACATE_GRACE_MS`, or who left the Room. Kinds without it start no grace.
  readonly vacate?: (userId: UserId, intentId: IntentId) => ActorIntent;
  // Whether a game still has a Seat for a newcomer, which keeps a public
  // Room listed in the Lobby (rooms-worker).
  readonly hasOpenSeat?: (state: TState) => boolean;
  // For tables with Seats and a queue: how full it is, and the most Players
  // its queue holds. Such a table stays listed while anyone is connected and
  // its queue has room.
  readonly table?: { readonly fill: (state: TState) => SeatFill; readonly queueCap: number };
  // For kinds with Seats: the Players holding one now. Guest Rooms
  // (rooms-worker) let only these send chat, and name them by their Seat.
  readonly seatHolders?: (state: TState) => ReadonlyArray<SeatHolder>;
  readonly intentPolicy?: IntentPolicy;
  // Builds the kind's own instruments on `meter` (once per Room).
  readonly metrics?: (meter: Meter) => KindMetrics;
};

// The one place a kind's state type is forgotten. A host keeps Rooms of
// several kinds side by side, so it holds each kind's module at `unknown`
// state. That is sound only because a host hands a module back nothing but
// the state that same module made (`initialState`, `rehydrate`, `handle`),
// never another kind's: keep it so, and erase nowhere else.
export function eraseState<TState>(module: RoomKindModule<TState>): RoomKindModule {
  // SAFETY: every state the erased module's members take is one its own
  // `initialState`, `rehydrate` or `handle` returned (see above), so it is a
  // `TState` whatever its static type.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the one sanctioned erasure (above)
  return module as RoomKindModule;
}
