import { ITEM_NAMES } from "../content/items";
import type { StartRefusal } from "../engine/engine";

// Why a Start (or a Fight) is refused, in words.
export function refusalLabel(refusal: StartRefusal): string {
  return refusal.kind === "level"
    ? `Locked until Level ${refusal.level}`
    : `Not enough ${ITEM_NAMES[refusal.item]}`;
}
