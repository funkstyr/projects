import { type } from "arktype";

import type { EventEnvelope } from "@projects/room-protocol/envelope";
import type { EventKind } from "@projects/room-protocol/kinds";
import {
  gameStartedPayload,
  tributeReturnedPayload,
  tributeStartedPayload,
} from "@projects/room-protocol/royalty";

// What a client may see of one event, or null to send it nobody.
type Redactor = (event: EventEnvelope) => EventEnvelope | null;

const asIs: Redactor = (event) => event;

function withoutSeed(payload: { seed?: number } | InstanceType<typeof type.errors>) {
  return (event: EventEnvelope): EventEnvelope | null => {
    if (payload instanceof type.errors) {
      return null;
    }

    const { seed: _seed, ...wire } = payload;

    return { ...event, payload: wire };
  };
}

// Server-only fields never leave: deal seeds, and which cards a tribute
// returned (only the two Seats involved see those, in their hands). Keyed by
// every event kind in the protocol, so a new one fails tsc here until someone
// decides what a Royalty Room's clients may see of it. It fails closed: an
// event whose payload doesn't decode, or of a kind not listed, is dropped.
const REDACTION = {
  "royalty.game_started": (event) => withoutSeed(gameStartedPayload(event.payload))(event),
  "royalty.tribute_started": (event) => withoutSeed(tributeStartedPayload(event.payload))(event),
  "royalty.tribute_returned": (event) => {
    const returned = tributeReturnedPayload(event.payload);

    if (returned instanceof type.errors) {
      return null;
    }

    const { cards: _cards, ...wire } = returned;

    return { ...event, payload: wire };
  },

  // Public as they are: the Table's own moves, and per-viewer snapshots
  // (`view` builds each one for its viewer).
  "royalty.state_snapshot": asIs,
  "royalty.hand_played": asIs,
  "royalty.passed": asIs,
  "royalty.game_ended": asIs,
  "royalty.started": asIs,
  "royalty.seat_changed": asIs,
  "royalty.tribute_asked": asIs,
  "royalty.tribute_hit": asIs,
  "royalty.tribute_miss": asIs,

  // The host's, and the chat a Royalty Room carries beside the Game.
  "room.snapshot": asIs,
  "room.intent_rejected": asIs,
  "room.member_joined": asIs,
  "room.member_left": asIs,
  "room.closed": asIs,
  "room.next": asIs,
  "room.member_online": asIs,
  "room.member_offline": asIs,
  "room.member_renamed": asIs,
  "chat.message_sent": asIs,
  "chat.typing": asIs,

  // Never in a Royalty Room; nothing of theirs is secret.
  "tictactoe.state_snapshot": asIs,
  "tictactoe.game_started": asIs,
  "tictactoe.moved": asIs,
} satisfies Record<EventKind, Redactor>;

const redactors = new Map<string, Redactor>(Object.entries(REDACTION));

export function redactRoyaltyEvent(event: EventEnvelope): EventEnvelope | null {
  return redactors.get(event.kind)?.(event) ?? null;
}
