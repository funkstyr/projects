import { equipRefusal } from "../combat/combat-stats";
import type { EquipRefusal } from "../combat/combat-stats";
import { gearOf } from "../content/gear";
import type { EquipmentSlot } from "../content/gear";
import type { ItemId } from "../content/items";
import { isFight, settle, startRefusalForFight } from "./engine";
import type { Save } from "./engine";

// Why Gear can't go on or come off: its Equip Requirement, or a running Fight that would turn
// Too Strong, or be left without Ammunition for its new style (a started Fight only ends by
// running out).
export type GearChangeRefusal =
  | EquipRefusal
  | { kind: "too-strong" }
  | { kind: "no-ammunition" }
  | { kind: "inputs"; item: ItemId };

// Wears one unit of this Gear, returning any piece it replaces to its stack. A running Fight
// is settled first, so Completions already due keep the old pace. Refused, nothing changes.
export function equip(save: Save, item: ItemId, now: number): Save {
  const settled = settle(save, now).save;
  const next = wearing(settled, item);

  return next === null || fightRefusal(next) !== null ? save : next;
}

// Takes off whatever this slot holds and puts it back on its stack. Refused, nothing changes.
export function unequip(save: Save, slot: EquipmentSlot, now: number): Save {
  if (save.equipment[slot] === undefined) {
    return save;
  }

  const next = takingOff(settle(save, now).save, slot);

  return fightRefusal(next) === null ? next : save;
}

// Null when this Gear can be equipped now.
export function equipChangeRefusal(save: Save, item: ItemId): GearChangeRefusal | null {
  const next = wearing(save, item);

  return next === null ? equipRefusal(save, item) : fightRefusal(next);
}

// Null when this slot's Gear can be taken off now.
export function unequipRefusal(save: Save, slot: EquipmentSlot): GearChangeRefusal | null {
  return save.equipment[slot] === undefined ? null : fightRefusal(takingOff(save, slot));
}

function wearing(save: Save, item: ItemId): Save | null {
  const gear = gearOf(item);

  if (gear === null || equipRefusal(save, item) !== null) {
    return null;
  }

  const items = withCount(save.items, item, -1);
  const replaced = save.equipment[gear.slot];

  return {
    ...save,
    items: replaced === undefined ? items : withCount(items, replaced, 1),
    equipment: { ...save.equipment, [gear.slot]: item },
  };
}

function takingOff(save: Save, slot: EquipmentSlot): Save {
  const worn = save.equipment[slot];

  if (worn === undefined) {
    return save;
  }

  const { [slot]: _removed, ...equipment } = save.equipment;

  return { ...save, items: withCount(save.items, worn, 1), equipment };
}

// Why the running Fight couldn't go on with this Save's Gear: Too Strong, or without
// Ammunition (none for the style, or too little for one kill). Running short of Food is not
// a refusal: the Fight ends out of it, as it would have.
function fightRefusal(save: Save): GearChangeRefusal | null {
  const active = save.activeAction;

  if (active === null || !isFight(active)) {
    return null;
  }

  const refusal = startRefusalForFight(save, active.mob, active.food, active.ammo ?? null);

  if (refusal?.kind === "too-strong" || refusal?.kind === "no-ammunition") {
    return refusal;
  }

  return refusal?.kind === "inputs" && refusal.item !== active.food ? refusal : null;
}

function withCount(items: Save["items"], item: ItemId, change: number): Save["items"] {
  return { ...items, [item]: (items[item] ?? 0) + change };
}
