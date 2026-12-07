import { useCallback, useId } from "react";
import type { JSX } from "react";

import { Button } from "@projects/core-ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@projects/core-ui/card";
import { cn } from "@projects/core-ui/utils";

import type { EquipmentSlot, Gear } from "../content/gear";
import { SLOT_NAMES, slotsFor } from "../content/gear";
import { ITEM_NAMES } from "../content/item-names";
import type { ItemId } from "../content/items";
import type { GearChangeRefusal } from "../engine/equipment";
import { ItemIcon } from "../icons/item-icon";
import { equipRefusalLabel, gearStatLabel } from "./gear-labels";

type SlotCardProps = {
  slot: EquipmentSlot;
  worn: Gear | null;
  // Why the worn piece can't come off now, if it can't.
  unequipRefused: GearChangeRefusal | null;
  // Held Gear for this slot, each with why it can't be equipped, if it can't.
  held: ReadonlyArray<{ gear: Gear; refusal: GearChangeRefusal | null }>;
  onEquip: (item: ItemId, slot: EquipmentSlot) => void;
  onUnequip: (slot: EquipmentSlot) => void;
};

export function SlotCard({
  slot,
  worn,
  unequipRefused,
  held,
  onEquip,
  onUnequip,
}: SlotCardProps): JSX.Element {
  const nameId = useId();

  const reasonId = useId();

  const handleUnequip = useCallback(() => {
    onUnequip(slot);
  }, [onUnequip, slot]);

  // An empty slot with nothing held to fit it is a one-line tile, half a row on a phone.
  const tile = worn === null && held.length === 0;

  return (
    <article
      aria-labelledby={nameId}
      className={cn("grid @xl:mb-2 @xl:break-inside-avoid", !tile && "col-span-2")}
    >
      <Card size="sm" className="h-full @xl:h-auto">
        <CardHeader>
          <CardTitle id={nameId}>{SLOT_NAMES[slot]}</CardTitle>

          {worn === null ? (
            <CardAction>
              <p className="text-muted-foreground">Empty</p>
            </CardAction>
          ) : null}
        </CardHeader>

        {tile ? null : (
          <CardContent className="grid gap-2">
            {worn === null ? null : (
              <div className="grid gap-1">
                <div className="flex items-center justify-between gap-4">
                  <GearLine gear={worn} />

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={unequipRefused !== null}
                    focusableWhenDisabled
                    aria-label={`Unequip ${ITEM_NAMES[worn.item]}`}
                    aria-describedby={unequipRefused === null ? undefined : reasonId}
                    onClick={handleUnequip}
                  >
                    Unequip
                  </Button>
                </div>

                {unequipRefused === null ? null : (
                  <p
                    id={reasonId}
                    className="text-xs font-medium text-amber-700 dark:text-amber-400"
                  >
                    {equipRefusalLabel(unequipRefused)}
                  </p>
                )}
              </div>
            )}

            {held.map(({ gear, refusal }, index) => (
              <EquipRow
                key={gear.item}
                slot={slot}
                gear={gear}
                refusal={refusal}
                ruled={worn !== null || index > 0}
                onEquip={onEquip}
              />
            ))}
          </CardContent>
        )}
      </Card>
    </article>
  );
}

function GearLine({ gear }: { gear: Gear }): JSX.Element {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2">
      <ItemIcon item={gear.item} className="size-5 shrink-0" />
      <span>{ITEM_NAMES[gear.item]}</span>
      <span className="text-muted-foreground">{gearStatLabel(gear)}</span>
    </span>
  );
}

type EquipRowProps = {
  slot: EquipmentSlot;
  gear: Gear;
  refusal: GearChangeRefusal | null;
  // Whether a rule separates this row from the one above it.
  ruled: boolean;
  onEquip: (item: ItemId, slot: EquipmentSlot) => void;
};

function EquipRow({ slot, gear, refusal, ruled, onEquip }: EquipRowProps): JSX.Element {
  const reasonId = useId();

  const handleEquip = useCallback(() => {
    onEquip(gear.item, slot);
  }, [gear.item, onEquip, slot]);

  // A ring shows in both ring cards, so each button names its slot to stay unique.
  const label =
    slotsFor(gear.slot).length > 1
      ? `Equip ${ITEM_NAMES[gear.item]} in ${SLOT_NAMES[slot]}`
      : `Equip ${ITEM_NAMES[gear.item]}`;

  return (
    <div className={ruled ? "grid gap-1 border-t pt-2" : "grid gap-1"}>
      <div className="flex items-center justify-between gap-4">
        <GearLine gear={gear} />

        <Button
          type="button"
          size="sm"
          disabled={refusal !== null}
          focusableWhenDisabled
          aria-label={label}
          aria-describedby={refusal === null ? undefined : reasonId}
          onClick={handleEquip}
        >
          Equip
        </Button>
      </div>

      {refusal === null ? null : (
        <p id={reasonId} className="text-xs font-medium text-amber-700 dark:text-amber-400">
          {equipRefusalLabel(refusal)}
        </p>
      )}
    </div>
  );
}
