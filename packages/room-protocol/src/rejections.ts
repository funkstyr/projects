import type { RoomKind } from "./room-kind";

// Why a Room refuses an intent: the `reason` of `room.intent_rejected`. Each
// list is the whole set its producers may send, so renaming or dropping one
// fails tsc wherever a host sends it or a client words it.

// Refusals a host sends for a Room of any kind, around its reducer: the
// frame (`decodeIntent`), the sender's standing, a closed Room, a repeat,
// Play again's next Room.
export const HOST_REJECTIONS = [
  "invalid_json",
  "invalid_intent",
  "unknown_intent_kind",
  "system_only_intent",
  "unsupported_intent",
  "spectator_cannot_act",
  "not_a_member",
  "auth_lost",
  "membership_cap",
  "room_full",
  "room_closed",
  "duplicate_intent",
  "invalid_next_room",
  "next_room_unavailable",
] as const;

// Chat's, in any Room that takes it (Royalty on the rooms-worker only from a
// guest holding a Seat: `seat_required`).
export const CHAT_REJECTIONS = [
  "rate_limit_send_message",
  "seat_required",
  "invalid_payload",
] as const;

export const ROYALTY_REJECTIONS = [
  "rate_limit_game_action",
  "rate_limit_tribute",
  "already_seated",
  "already_queued",
  "queue_full",
  "not_seated",
  "already_started",
  "game_in_progress",
  "tribute_in_progress",
  "no_game_in_progress",
  "not_your_turn",
  "not_a_bot_seat",
  "illegal_hand",
  "illegal_move",
  "cannot_pass_lead",
  "no_tribute_in_progress",
  "no_asks_left",
  "not_your_ask",
  "card_known",
  "not_your_return",
  "ask_not_done",
  "wrong_return_count",
  "cards_not_held",
  "not_host",
  "room_not_closed",
  "next_room_set",
] as const;

export const TICTACTOE_REJECTIONS = [
  "game_over",
  "game_in_progress",
  "not_your_turn",
  "illegal_move",
  "not_a_player",
] as const;

// Each kind's own refusals. A Royalty Room also takes chat, so it may send
// chat's too (`RoomRejection`).
export const KIND_REJECTIONS = {
  chat: CHAT_REJECTIONS,
  royalty: ROYALTY_REJECTIONS,
  tictactoe: TICTACTOE_REJECTIONS,
} as const satisfies Record<RoomKind, ReadonlyArray<string>>;

export type HostRejection = (typeof HOST_REJECTIONS)[number];

export type ChatRejection = (typeof CHAT_REJECTIONS)[number];

export type KindRejection<K extends RoomKind> = (typeof KIND_REJECTIONS)[K][number];

// What a Room of kind `K` may refuse with.
export type RoomRejection<K extends RoomKind> =
  | HostRejection
  | KindRejection<K>
  | (K extends "royalty" ? ChatRejection : never);

// Every reason on the wire.
export type RejectionReason = RoomRejection<RoomKind>;

// Whether a reason is one of `kind`'s own (not the host's): each game's copy
// words its own reasons in a table keyed by them, so a new one fails tsc there.
export function isKindRejection<K extends RoomKind>(
  kind: K,
  reason: RejectionReason,
): reason is KindRejection<K> {
  const own: ReadonlyArray<string> = KIND_REJECTIONS[kind];

  return own.includes(reason);
}

export const REJECTION_REASONS: ReadonlyArray<RejectionReason> = [
  ...new Set([
    ...HOST_REJECTIONS,
    ...CHAT_REJECTIONS,
    ...ROYALTY_REJECTIONS,
    ...TICTACTOE_REJECTIONS,
  ]),
];
