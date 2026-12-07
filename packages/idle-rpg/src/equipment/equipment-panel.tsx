import { useId } from "react";
import type { JSX } from "react";

import { EQUIPMENT_SLOTS, GEAR, gearOf, isGearFor } from "../content/gear";
import type { EquipmentSlot } from "../content/gear";
import type { ItemId } from "../content/items";
import type { Save } from "../engine/engine";
import { equipChangeRefusal, unequipRefusal } from "../engine/equipment";
import { SlotCard } from "./slot-card";

type EquipmentPanelProps = {
  save: Save;
  onEquip: (item: ItemId, slot: EquipmentSlot) => void;
  onUnequip: (slot: EquipmentSlot) => void;
};

// The Gear held that fits a slot (a ring fits both ring slots), bar the piece it already
// wears, with why each can't be equipped there.
function heldFor(save: Save, slot: EquipmentSlot) {
  return GEAR.filter(
    (gear) =>
      isGearFor(slot, gear.item) &&
      gear.item !== save.equipment[slot] &&
      (save.items[gear.item] ?? 0) > 0,
  ).map((gear) => ({ gear, refusal: equipChangeRefusal(save, gear.item, slot) }));
}

// One card per Equipment Slot: what it holds, and the held Gear that fits it.
export function EquipmentPanel({ save, onEquip, onUnequip }: EquipmentPanelProps): JSX.Element {
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="grid gap-3">
      <h3 id={headingId} className="text-base font-semibold">
        Equipment
      </h3>

      {/* Narrow, a dense grid: a half-row empty tile fills the gap a full-row card leaves, and
          tiles hold no control, so the reordering never moves the focus order. Wider, two
          columns that slots flow down in order, each card its own height. */}
      <div className="grid grid-flow-dense grid-cols-2 gap-2 @xl:block @xl:columns-2 @4xl:columns-3">
        {EQUIPMENT_SLOTS.map((slot) => {
          const worn = save.equipment[slot];

          return (
            <SlotCard
              key={slot}
              slot={slot}
              worn={worn === undefined ? null : gearOf(worn)}
              unequipRefused={unequipRefusal(save, slot)}
              held={heldFor(save, slot)}
              onEquip={onEquip}
              onUnequip={onUnequip}
            />
          );
        })}
      </div>
    </section>
  );
}
