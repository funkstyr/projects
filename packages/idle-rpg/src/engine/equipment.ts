import { equipRefusal } from "../combat/combat-stats";
import { gearOf } from "../content/gear";
import type { EquipmentSlot } from "../content/gear";
import type { ItemId } from "../content/items";
import { settle } from "./engine";
import type { Save } from "./engine";

// Wears one unit of this Gear, returning any piece it replaces to its stack. A running Fight
// is settled first, so Completions already due keep the old pace. Refused, nothing changes.
export function equip(save: Save, item: ItemId, now: number): Save {
  const settled = settle(save, now).save;
  const gear = gearOf(item);

  if (gear === null || equipRefusal(settled, item) !== null) {
    return save;
  }

  const items = withCount(settled.items, item, -1);
  const replaced = settled.equipment[gear.slot];

  return {
    ...settled,
    items: replaced === undefined ? items : withCount(items, replaced, 1),
    equipment: { ...settled.equipment, [gear.slot]: item },
  };
}

// Takes off whatever this slot holds and puts it back on its stack.
export function unequip(save: Save, slot: EquipmentSlot, now: number): Save {
  const worn = save.equipment[slot];

  if (worn === undefined) {
    return save;
  }

  const settled = settle(save, now).save;
  const { [slot]: _removed, ...equipment } = settled.equipment;

  return { ...settled, items: withCount(settled.items, worn, 1), equipment };
}

function withCount(items: Save["items"], item: ItemId, change: number): Save["items"] {
  return { ...items, [item]: (items[item] ?? 0) + change };
}
