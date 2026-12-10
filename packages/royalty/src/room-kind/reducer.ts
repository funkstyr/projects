import type { RoomSlug } from "@projects/room-protocol/ids";
import { inNamespace } from "@projects/room-protocol/kinds";
import type { InNamespace, KnownEvent } from "@projects/room-protocol/kinds";
import type { HostRejection } from "@projects/room-protocol/rejections";
import type { ActorIntent, ReducerContext, RoomReducer } from "@projects/room-protocol/room-kind";
import type { GameStartedPayload, SeatChangedPayload } from "@projects/room-protocol/royalty";

import { applyPlay, classifyHand, dealGame, gameIsOver } from "../engine";
import type { Seat } from "../engine";
import { royaltySignals } from "../room-signals";
import { allBotOccupancy } from "../seat-occupancy";
import { checkRoyaltyStep } from "./invariants";
import { botMove, humanMove } from "./moves";
import { emptyPlayLog, foldPlayLog } from "./play-log";
import { redactRoyaltyEvent } from "./redaction";
import { claim, release, seatAtNextDeal, start } from "./seating";
import { EMPTY_TALLY, tallyGame } from "./session-tally";
import { royaltyTable } from "./table";
import {
  botTributeMove,
  finishTribute,
  humanTributeMove,
  newTribute,
  replayTributeMove,
} from "./tribute";
import { eventBase } from "./types";
import type {
  RoyaltyEvent,
  RoyaltyGameStartedEvent,
  RoyaltyIntent,
  RoyaltyResult,
  RoyaltyState,
  RoyaltyTributeStartedEvent,
} from "./types";

export type { RoyaltyEvent, RoyaltyIntent, RoyaltyState } from "./types";

export const royaltyReducer: RoomReducer<ActorIntent, RoyaltyEvent, RoyaltyState> = {
  kind: "royalty",

  initialState(room): RoyaltyState {
    return {
      occupancy: allBotOccupancy(),
      queue: [],
      started: false,
      gameNumber: 0,
      game: null,
      rotation: null,
      tribute: null,
      playLog: emptyPlayLog(allBotOccupancy()),
      host: room.createdBy,
      closed: false,
      nextRoom: null,
      session: EMPTY_TALLY,
    };
  },

  rehydrate(state, durableEvents): RoyaltyState {
    let next = state;

    for (const event of durableEvents) {
      next = logged(next, replay(next, event), [event]);
    }

    // Once, on the Room as loaded: each state on the way was checked when it was live.
    checkRoyaltyStep(next);

    return next;
  },

  handle(state, intent, ctx): RoyaltyResult {
    const result = dispatch(state, intent, ctx);

    if (!result.ok) {
      return result;
    }

    const next = logged(state, result.state, result.emit);

    checkRoyaltyStep(next);

    return { ...result, state: next, signals: royaltySignals(state, next) };
  },

  view(state, viewerUserId) {
    return { kind: "royalty.state_snapshot", payload: royaltyTable(state, viewerUserId) };
  },

  // Server-only fields never leave, and what can't be read isn't sent
  // (`redaction.ts`).
  redact: redactRoyaltyEvent,
};

function dispatch(state: RoyaltyState, intent: ActorIntent, ctx: ReducerContext): RoyaltyResult {
  // Play again is the one thing a closed Room still takes.
  if (intent.kind === "royalty.play_again") {
    return playAgain(state, intent.payload.nextSlug, ctx);
  }

  // Another kind's intent routed here (hosts are kind-agnostic).
  if (!inNamespace(intent, "royalty")) {
    return { ok: false, reason: unsupported(intent) };
  }

  // A closed Room plays nothing more, and nobody sits down in it.
  if (state.closed) {
    return { ok: false, reason: "room_closed" };
  }

  switch (intent.kind) {
    case "royalty.bot_tick": {
      const tick = intent.payload;

      if (tick.action === "deal") {
        return deal(state, tick.seed, ctx);
      }

      return tick.action === "ask" || tick.action === "return"
        ? botTributeMove(state, tick, ctx)
        : botMove(state, tick, ctx);
    }

    case "royalty.play_hand":
      return humanMove(state, intent.payload, ctx);
    case "royalty.pass":
      return humanMove(state, "pass", ctx);
    case "royalty.tribute_ask":
      return humanTributeMove(state, { kind: "ask", card: intent.payload.card }, ctx);
    case "royalty.tribute_return":
      return humanTributeMove(state, { kind: "return", cards: intent.payload.cards }, ctx);
    case "royalty.claim_seat":
      return claim(state, ctx);
    case "royalty.release_seat":
      return release(state, ctx.fromUserId, ctx.fromUserId, ctx);
    case "royalty.vacate":
      return release(state, intent.payload.userId, null, ctx);
    case "royalty.start":
      return start(state, ctx);
    case "royalty.close_room":
      return closeRoom(state, ctx);
    default: {
      const unknownIntent: never = intent;

      throw new Error(`unhandled Royalty intent: ${JSON.stringify(unknownIntent)}`);
    }
  }
}

// Folds a step's events into the play log, against the Game as it was before.
function logged(
  before: RoyaltyState,
  after: RoyaltyState,
  events: ReadonlyArray<KnownEvent>,
): RoyaltyState {
  let playLog = before.playLog;

  for (const event of events) {
    playLog = foldPlayLog(playLog, event, before.game);
  }

  return { ...after, playLog };
}

// Deals the next Game. After a finished Game this opens its tribute instead,
// on this seed; the Game starts once the tribute is done. Seats change here,
// so a Player rotated in pays the Joker's tribute from their fresh hand.
function deal(state: RoyaltyState, seed: number, ctx: ReducerContext): RoyaltyResult {
  if (state.tribute !== null) {
    return { ok: false, reason: "tribute_in_progress" };
  }

  if (state.game !== null && !gameIsOver(state.game)) {
    return { ok: false, reason: "game_in_progress" };
  }

  const seated = seatAtNextDeal(state, ctx);
  const before = seated?.state ?? state;
  const emit: Array<RoyaltyEvent> = seated === null ? [] : [seated.event];

  if (before.game !== null) {
    const started: RoyaltyTributeStartedEvent = {
      ...eventBase(ctx, null),
      kind: "royalty.tribute_started",
      payload: { gameNumber: before.gameNumber + 1, seed },
    };

    return {
      ok: true,
      state: { ...before, tribute: newTribute(before.game, seed) },
      emit: [...emit, started],
    };
  }

  const game = dealGame(seed, "three-of-clubs-holder");
  const gameNumber = before.gameNumber + 1;

  const started: RoyaltyGameStartedEvent = {
    ...eventBase(ctx, null),
    kind: "royalty.game_started",
    payload: { gameNumber, opener: game.turn, seed },
  };

  return {
    ok: true,
    state: { ...before, started: true, gameNumber, game },
    emit: [...emit, started],
  };
}

// The host ends the Room for everyone. The hosts close every connection once
// `room.closed` is out; each viewer's Table then carries their summary.
function closeRoom(state: RoyaltyState, ctx: ReducerContext): RoyaltyResult {
  if (ctx.fromUserId !== state.host) {
    return { ok: false, reason: "not_host" };
  }

  return {
    ok: true,
    state: { ...state, closed: true },
    emit: [{ ...eventBase(ctx, ctx.fromUserId), kind: "room.closed", payload: {} }],
  };
}

// After closing the Room, the host points everyone at the next one, once.
// The hosts have already checked the host created that Royalty Room.
function playAgain(state: RoyaltyState, nextSlug: RoomSlug, ctx: ReducerContext): RoyaltyResult {
  if (ctx.fromUserId !== state.host) {
    return { ok: false, reason: "not_host" };
  }

  if (!state.closed) {
    return { ok: false, reason: "room_not_closed" };
  }

  if (state.nextRoom !== null) {
    return { ok: false, reason: "next_room_set" };
  }

  return {
    ok: true,
    state: { ...state, nextRoom: nextSlug },
    emit: [{ ...eventBase(ctx, ctx.fromUserId), kind: "room.next", payload: { slug: nextSlug } }],
  };
}

// Rebuilds state from the durable log. Moves go back through the engine, so a
// tampered or stale log can't put an illegal Hand on the table either.
function replay(state: RoyaltyState, event: KnownEvent): RoyaltyState {
  if (inNamespace(event, "room")) {
    return replayRoom(state, event);
  }

  // Chat in the Room is chat's to replay.
  return inNamespace(event, "royalty") ? replayRoyalty(state, event) : state;
}

function replayRoom(state: RoyaltyState, event: InNamespace<KnownEvent, "room">): RoyaltyState {
  switch (event.kind) {
    case "room.closed":
      return { ...state, closed: true };
    case "room.next":
      return { ...state, nextRoom: event.payload.slug };

    // Presence and snapshots: never stored, and none moves the Table.
    case "room.snapshot":
    case "room.intent_rejected":
    case "room.member_joined":
    case "room.member_left":
    case "room.member_online":
    case "room.member_offline":
    case "room.member_renamed":
      return state;
    default: {
      const unknownEvent: never = event;

      throw new Error(`unhandled Room event: ${JSON.stringify(unknownEvent)}`);
    }
  }
}

function replayRoyalty(
  state: RoyaltyState,
  event: InNamespace<KnownEvent, "royalty">,
): RoyaltyState {
  switch (event.kind) {
    case "royalty.started":
      return { ...state, started: true };
    case "royalty.game_ended": {
      // The tally rides on each game_ended whole, so it outlives the early
      // Games the log prunes. An older host's has none: count this Game.
      const { session, titles } = event.payload;

      return { ...state, session: session ?? tallyGame(state.session, state.occupancy, titles) };
    }

    case "royalty.seat_changed":
      return replaySeatChanged(state, event.payload);
    case "royalty.tribute_started": {
      const { seed } = event.payload;
      const game = state.game;

      return seed === undefined || game === null || !gameIsOver(game)
        ? state
        : { ...state, tribute: newTribute(game, seed) };
    }

    case "royalty.tribute_asked": {
      const { role, seat, card } = event.payload;

      return replayTributeMove(state, role, seat, { kind: "ask", card });
    }

    case "royalty.tribute_returned": {
      const { role, seat, cards } = event.payload;

      return cards === undefined
        ? state
        : replayTributeMove(state, role, seat, { kind: "return", cards });
    }

    case "royalty.game_started":
      return replayGameStarted(state, event.payload);
    case "royalty.hand_played": {
      const hand = classifyHand(event.payload.hand.cards);

      return hand === null ? state : replayMove(state, event.payload.seat, { kind: "play", hand });
    }

    case "royalty.passed":
      return replayMove(state, event.payload.seat, { kind: "pass" });

    // The play log's alone (a hit or miss is the ask it follows), or never
    // stored: none moves the Table.
    case "royalty.tribute_hit":
    case "royalty.tribute_miss":
    case "royalty.state_snapshot":
      return state;
    default: {
      const unknownEvent: never = event;

      throw new Error(`unhandled Royalty event: ${JSON.stringify(unknownEvent)}`);
    }
  }
}

function replaySeatChanged(state: RoyaltyState, payload: SeatChangedPayload): RoyaltyState {
  const [a, b, c, d] = payload.occupancy;

  if (a === undefined || b === undefined || c === undefined || d === undefined) {
    return state;
  }

  // A Rotation is only ever made at a deal, for the Game about to start.
  const { rotation } = payload;

  return {
    ...state,
    occupancy: [a, b, c, d],
    queue: payload.queue,
    rotation:
      rotation === undefined ? state.rotation : { ...rotation, gameNumber: state.gameNumber + 1 },
  };
}

function replayGameStarted(state: RoyaltyState, payload: GameStartedPayload): RoyaltyState {
  const { gameNumber, opener, seed, afterTribute } = payload;

  // The Game a tribute led into: deal it with the cards as exchanged.
  if (state.tribute !== null && state.game !== null) {
    return { ...finishTribute(state, state.game, state.tribute), started: true, gameNumber };
  }

  // Its tribute was pruned from the log: dealing it plain would be wrong.
  return seed === undefined || afterTribute === true
    ? state
    : { ...state, started: true, gameNumber, game: dealGame(seed, opener) };
}

function replayMove(
  state: RoyaltyState,
  seat: Seat,
  action: Parameters<typeof applyPlay>[2],
): RoyaltyState {
  return state.game === null ? state : { ...state, game: applyPlay(state.game, seat, action) };
}

// Another kind's intent routed here (the actor is kind-agnostic). One of
// Royalty's own that no case takes fails tsc here.
function unsupported(_intent: Exclude<ActorIntent, RoyaltyIntent>): HostRejection {
  return "unsupported_intent";
}
