import { type } from "arktype";

import { eventEnvelope } from "./envelope";
import { userId } from "./ids";
import { SNAPSHOT_EVENT_LIMIT } from "./limits";

export const roomMember = type({
  userId,
  // Slots run 0 to the Room kind's Member cap; Royalty's is the largest (12).
  slot: "0 <= number.integer < 12",
  displayName: "string",
  online: "boolean",
  lastSeenAt: "number.integer | null",
});

export type RoomMember = typeof roomMember.inferIn;

// Only emitted when `yourRole === "spectator"` was forced; absent on
// anonymous-spectator and full-room-spectator attaches.
export type SpectatorReason = "membership_cap";

export const roomSnapshotPayload = type({
  members: roomMember.array(),
  recentEvents: eventEnvelope.array().atMostLength(SNAPSHOT_EVENT_LIMIT),
  spectatorCount: "number.integer >= 0",
  yourRole: "'member' | 'spectator'",
  yourSlot: "(0 <= number.integer < 12) | null",
  yourUserId: "string | null",
  "reason?": "'membership_cap'",
});

export type RoomSnapshotPayload = typeof roomSnapshotPayload.inferIn;

export const intentRejectedPayload = type({
  // Empty when the frame was too broken to read an id from (`invalid_json`):
  // the hosts still answer it, and clients must be able to decode that.
  intentId: "string",
  // One of the reasons in `rejections.ts` (`RejectionReason`), spelt out so
  // the apps' builds can precompile it; `system.test.ts` holds the two equal.
  // A reason a client doesn't know fails to decode, which its decode-failure
  // report names.
  reason:
    "'invalid_json' | 'invalid_intent' | 'unknown_intent_kind' | 'system_only_intent' | 'unsupported_intent' | 'spectator_cannot_act' | 'not_a_member' | 'auth_lost' | 'membership_cap' | 'room_full' | 'room_closed' | 'duplicate_intent' | 'invalid_next_room' | 'next_room_unavailable' | 'rate_limit_send_message' | 'seat_required' | 'invalid_payload' | 'rate_limit_game_action' | 'rate_limit_tribute' | 'already_seated' | 'already_queued' | 'queue_full' | 'not_seated' | 'already_started' | 'game_in_progress' | 'tribute_in_progress' | 'no_game_in_progress' | 'not_your_turn' | 'not_a_bot_seat' | 'illegal_hand' | 'illegal_move' | 'cannot_pass_lead' | 'no_tribute_in_progress' | 'no_asks_left' | 'not_your_ask' | 'card_known' | 'not_your_return' | 'ask_not_done' | 'wrong_return_count' | 'cards_not_held' | 'not_host' | 'room_not_closed' | 'next_room_set' | 'game_over' | 'not_a_player'",
  // What a refused frame got wrong (`invalid_intent`: the schema's summary;
  // `unknown_intent_kind`: the kind), for logs. Clients word the reason.
  "detail?": "string",
});

export type IntentRejectedPayload = typeof intentRejectedPayload.inferIn;
