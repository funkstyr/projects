import type { IntentId, UserId } from "@projects/room-protocol/ids";

// How many (user, intent id) pairs a Room remembers. A client resends its
// queued intents as soon as it reconnects (PartySocket flushes them), so the
// repeats it guards against come seconds after the first, well inside this.
export const SEEN_INTENTS_CAP = 256;

// The (user, intent id) pairs a Room has taken lately, oldest first. Pure and
// I/O-free: the Bun actor and the rooms-worker's Durable Object each keep one
// per Room, in memory, like the send budgets.
export type SeenIntents = { readonly cap: number; readonly keys: Set<string> };

export function createSeenIntents(cap: number = SEEN_INTENTS_CAP): SeenIntents {
  return { cap, keys: new Set() };
}

// `duplicate_intent` when `userId` has already sent `intentId` (among the
// newest `cap`); otherwise records it, dropping the oldest past the cap, and
// returns null. Ids are the client's own, so they are kept per user.
export function repeatedIntent(
  seen: SeenIntents,
  userId: UserId,
  intentId: IntentId,
): "duplicate_intent" | null {
  const key = `${userId}\u0000${intentId}`;

  if (seen.keys.has(key)) {
    return "duplicate_intent";
  }

  seen.keys.add(key);

  for (const oldest of seen.keys) {
    if (seen.keys.size <= seen.cap) {
      break;
    }

    seen.keys.delete(oldest);
  }

  return null;
}
