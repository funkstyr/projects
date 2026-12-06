import { ITEM_NAMES } from "../content/item-names";
import type { StopReason } from "../engine/engine";

export function stopReasonLabel(reason: StopReason): string {
  return reason.kind === "stopped"
    ? "Stopped."
    : `Out of ${ITEM_NAMES[reason.item].toLowerCase()}.`;
}
