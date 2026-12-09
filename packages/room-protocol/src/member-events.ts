import { type } from "arktype";

import { userId } from "./ids";

// Slots run 0 to the Room kind's Member cap; Royalty's is the largest (12).
const slot = "0 <= number.integer < 12";

export const memberJoinedPayload = type({
  userId,
  slot,
  displayName: "string >= 1",
});

export type MemberJoinedPayload = typeof memberJoinedPayload.inferIn;

export const memberLeftPayload = type({
  userId,
  slot,
  reason: "'left' | 'ttl_expired'",
});

export type MemberLeftPayload = typeof memberLeftPayload.inferIn;

// `displayName` is the Member's name as they come online, so a rename made
// while they were away reaches everyone in the Room. A guest Room (the
// rooms-worker) sends a seated guest's Seat name ("North") on it, since
// guests have no display names. Optional: older frames send none.
export const memberOnlinePayload = type({
  userId,
  slot,
  "displayName?": "string >= 1",
});

export type MemberOnlinePayload = typeof memberOnlinePayload.inferIn;

export const memberOfflinePayload = type({
  userId,
  slot,
});

export type MemberOfflinePayload = typeof memberOfflinePayload.inferIn;

// A connected Member renamed themselves (`account.updateProfile`): every
// Room they're in announces the new name, so rosters and old messages
// re-render without a reconnect. Guest Rooms never send it.
export const memberRenamedPayload = type({
  userId,
  displayName: "string >= 1",
});

export type MemberRenamedPayload = typeof memberRenamedPayload.inferIn;
