import { ITEM_NAMES } from "../content/item-names";
import type { StartRefusal } from "../engine/engine";

// Why a Start (or a Fight) is refused, in words.
export function refusalLabel(refusal: StartRefusal): string {
  if (refusal.kind === "level") {
    return `Locked until Level ${refusal.level}`;
  }

  if (refusal.kind === "no-ammunition") {
    return "Needs Ammunition";
  }

  return refusal.kind === "inputs" ? `Not enough ${ITEM_NAMES[refusal.item]}` : "Too strong";
}
