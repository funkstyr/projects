import type { EventEnvelope } from "@projects/room-protocol/envelope";
import { eventPosition, userId } from "@projects/room-protocol/ids";
import type { EventPosition, UserId } from "@projects/room-protocol/ids";
import { invariant } from "@projects/room-protocol/invariant";
import { decodeEvent, durable } from "@projects/room-protocol/kinds";
import type { KnownEvent } from "@projects/room-protocol/kinds";
import type { RejectionReason } from "@projects/room-protocol/rejections";
import type { ActorIntent, RoomSignal, KindReducer } from "@projects/room-protocol/room-kind";

// The pure half of a Room step, shared by both hosts: the Bun RoomActor and
// the rooms-worker's Durable Object. Hosts own sockets, storage and locks;
// everything here runs (and is tested) without either. Nothing here may
// import I/O: the rooms-worker bundles it into workerd.

// The kind an intent or event belongs to: its name up to the first dot
// (`chat.send_message` → `chat`). `room.*` belongs to the host.
export function kindOf(name: string): string {
  const dot = name.indexOf(".");

  return dot === -1 ? name : name.slice(0, dot);
}

// Where a host's event ids and timestamps come from.
// The first position a Room's log takes, and the one after `position` (a
// counted one, or an emitted event's): the only places a position is counted
// rather than decoded or read from a log. The schema checks the result, so no
// cast is needed.
export const FIRST_POSITION: EventPosition = eventPosition.assert(0);

export function positionAfter(position: number): EventPosition {
  return eventPosition.assert(position + 1);
}

// The `fromUserId` the intents a Room feeds itself carry (a driver's ticks,
// vacates). Not a real User id.
export const SYSTEM_USER_ID: UserId = userId.assert("system");

export type EventClock = { now: () => number; nextEventId: () => string };

export type RoomStep<TState> =
  | {
      ok: true;
      state: TState;
      // In emit order, each stamped with its position; transient events
      // carry the position the next durable event will take.
      events: Array<EventEnvelope>;
      nextPosition: EventPosition;
      signals: Array<RoomSignal>;
    }
  | { ok: false; reason: RejectionReason };

// Runs one intent through the reducer and stamps each durable event with the
// Room's next position. Nothing is committed: the caller persists the
// durable `events` before adopting `state`. Throws when a durable event
// wouldn't decode at replay (`checkDurableEvents`), before anything is stored.
export function stepRoom<TState>(
  reducer: KindReducer<TState>,
  state: TState,
  intent: ActorIntent,
  fromUserId: UserId,
  nextPosition: EventPosition,
  clock: EventClock,
): RoomStep<TState> {
  const result = reducer.handle(state, intent, { ...clock, fromUserId });

  if (!result.ok) {
    return { ok: false, reason: result.reason };
  }

  let position = nextPosition;
  const events: Array<EventEnvelope> = [];

  for (const event of result.emit) {
    events.push({ ...event, position });

    if (event.durable) {
      position = positionAfter(position);
    }
  }

  // Before the caller writes any of them: an event replay would drop throws the whole step.
  checkDurableEvents(events);

  return {
    ok: true,
    state: result.state,
    events,
    nextPosition: position,
    signals: result.signals ?? [],
  };
}

// What a host-sent event says; `serverEvent` stamps the rest.
export type ServerEventBody = Pick<EventEnvelope, "kind" | "payload" | "durable">;

// An event the host itself sends (snapshot, rejection, view, membership),
// from nobody, at `position`. A durable one is checked like a step's.
export function serverEvent(
  body: ServerEventBody,
  position: EventPosition,
  clock: EventClock,
): EventEnvelope {
  const event = { ...body, id: clock.nextEventId(), ts: clock.now(), position, from: null };

  checkDurableEvents([event]);

  return event;
}

// Tells only the sender their intent was refused, and why.
// `detail` says what a refused frame got wrong (`decodeIntent`'s), for logs.
export function rejectionEnvelope(
  intentId: string,
  reason: RejectionReason,
  position: EventPosition,
  clock: EventClock,
  detail?: string,
): EventEnvelope {
  const payload = detail === undefined ? { intentId, reason } : { intentId, reason, detail };

  return serverEvent({ kind: "room.intent_rejected", payload, durable: false }, position, clock);
}

// The kind's per-viewer view (e.g. the Royalty Table), sent on attach and
// after every change. Null when the kind has no view for this viewer.
export function viewEnvelope<TState>(
  reducer: KindReducer<TState>,
  state: TState,
  viewerId: UserId | null,
  position: EventPosition,
  clock: EventClock,
): EventEnvelope | null {
  const view = reducer.view?.(state, viewerId);

  if (view === undefined || view === null) {
    return null;
  }

  return serverEvent({ ...view, durable: false }, position, clock);
}

// One row of a Room's stored event log. `event` is null when the row no
// longer reads as a known durable event (legacy or malformed): it is skipped,
// but still holds its position.
export type LoggedEvent = { position: EventPosition; event: KnownEvent | null };

export type ReplayedLog<TState> = {
  state: TState;
  durableEvents: Array<KnownEvent>;
  nextPosition: EventPosition;
  // Whether the log holds `room.closed`: the Room was closed for good.
  closed: boolean;
  // Whether the log holds `room.next`: its host has sent everyone on.
  finished: boolean;
};

// Whether these events close the Room (`room.closed`, e.g. a Royalty host
// closing it). A host then refuses every later intent but Play again with
// `room_closed`; connections stay so viewers can follow the host onward.
export function closesRoom(events: ReadonlyArray<Pick<EventEnvelope, "kind">>): boolean {
  return events.some((event) => event.kind === "room.closed");
}

// Whether these events finish a closed Room (`room.next`: its host opened the
// next one). Nothing more can happen in it, so a host closes its connections
// once the events are broadcast; clients stop reconnecting on `room.next`.
export function finishesRoom(events: ReadonlyArray<Pick<EventEnvelope, "kind">>): boolean {
  return events.some((event) => event.kind === "room.next");
}

// What is stored must decode again: a durable event whose stored JSON the wire schema refuses
// (a payload TypeScript accepts past a length or range limit) or whose kind isn't durable would
// be dropped at the next replay. Both hosts write only events `stepRoom` or `serverEvent` made,
// so checking here, before either host writes, means such an event throws with nothing stored.
function checkDurableEvents(events: ReadonlyArray<EventEnvelope>): void {
  for (const event of events) {
    if (!event.durable) {
      continue;
    }

    const decoded = decodeEvent(JSON.stringify(event));

    if (!decoded.ok) {
      throw new Error(`${event.kind} wouldn't decode at replay: ${decoded.error}`);
    }

    if (!durable[decoded.value.kind]) {
      throw new Error(`${event.kind} isn't a durable kind, so replay would drop it`);
    }
  }
}

// Rebuilds a Room from its stored log, oldest first: the reducer's state
// and the position the next durable event takes.
export function replayLog<TState>(
  reducer: KindReducer<TState>,
  initial: TState,
  log: Iterable<LoggedEvent>,
): ReplayedLog<TState> {
  const durableEvents: Array<KnownEvent> = [];
  let nextPosition = FIRST_POSITION;

  for (const row of log) {
    if (row.event !== null) {
      durableEvents.push(row.event);
    }

    nextPosition = positionAfter(row.position);
  }

  return {
    state: reducer.rehydrate(initial, durableEvents),
    durableEvents,
    nextPosition,
    closed: closesRoom(durableEvents),
    finished: finishesRoom(durableEvents),
  };
}

// How many events of each kind a Room's stored log keeps.
export const EVENT_LOG_CAP = 500;

// Before a host stores a step's durable events: each takes the position after the one before,
// starting after the log's newest (`newest`, null for an empty log). A gap or a repeat means
// two writers, or a position counted twice. Throws (or, in production, reports and answers
// false: see `invariant`). The rooms-worker's store checks it: a Durable Object computes and
// stores a step in one synchronous transaction, so its log never skips. The Bun RoomActor
// doesn't: it moves its next position before an async write (a failed write leaves a hole on
// purpose) and a member's join or leave can commit around a step's events; replay takes both.
export function checkAppendOrder(
  newest: number | null,
  positions: ReadonlyArray<EventPosition>,
): boolean {
  const expected = (index: number): number | null =>
    index === 0 ? (newest === null ? null : newest + 1) : (positions[index - 1] ?? 0) + 1;

  const gap = positions.findIndex((position, index) => {
    const want = expected(index);

    return want !== null && position !== want;
  });

  return invariant(gap === -1, "event_positions_contiguous", {
    newest,
    expected: gap === -1 ? null : expected(gap),
    appended: gap === -1 ? null : (positions[gap] ?? null),
  });
}

// What pruning reads of one stored event.
export type LogEntry = { position: EventPosition; kind: string };

// Which of the Room's per-kind logs an event counts against, or null for one
// that is never pruned. The host's `room.*` events count against the Room's
// own kind (`primary`), so a Room of one kind is capped as it always was.
// `room.closed` and `room.next` count against none: dropping one would reopen
// a closed Room, or lose where its viewers went.
function logOf(kind: string, primary: string): string | null {
  if (kind === "room.closed" || kind === "room.next") {
    return null;
  }

  const owner = kindOf(kind);

  return owner === "room" ? primary : owner;
}

// The positions to delete, oldest first, so that each kind's log keeps its
// newest `cap` events: chat in a Royalty Room can't push out the Game's
// events, nor a Game the chat. Positions stay monotonic; the newest event
// is always kept, so the next position replayed from the log doesn't move.
export function prunedPositions(
  log: Iterable<LogEntry>,
  primary: string,
  cap: number = EVENT_LOG_CAP,
): Array<number> {
  const byLog = new Map<string, Array<number>>();

  for (const { position, kind } of [...log].toSorted((a, b) => a.position - b.position)) {
    const owner = logOf(kind, primary);

    if (owner !== null) {
      const positions = byLog.get(owner) ?? [];

      positions.push(position);
      byLog.set(owner, positions);
    }
  }

  return [...byLog.values()]
    .flatMap((positions) => positions.slice(0, Math.max(0, positions.length - cap)))
    .toSorted((a, b) => a - b);
}
