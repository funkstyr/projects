import { handTypeLabel } from "../card/card-labels";
import type { Hand } from "../engine";

// What the Play button says it will play: the selection's Hand type in the Table's words, short
// enough for a phone's dock ("Play doubles"; a run's length is on the lifted cards), or "Play
// cards" while the selection makes no Hand. Never just "Play": that is a word-subset of "Play
// log", which an agent would then confuse it with.
export function playLabel(candidate: Hand | null): string {
  return candidate === null ? "Play cards" : `Play ${handTypeLabel(candidate.type).toLowerCase()}`;
}
