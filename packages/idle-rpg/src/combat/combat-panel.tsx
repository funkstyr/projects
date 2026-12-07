import { useCallback, useMemo, useState } from "react";
import type { JSX } from "react";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@projects/core-ui/tabs";

import { ammunitionFor, firesIn, isAmmoId } from "../content/ammunition";
import type { AmmoId } from "../content/ammunition";
import { FOOD_HEAL, FOOD_IDS, isFoodId } from "../content/food";
import type { FoodId } from "../content/food";
import type { EquipmentSlot } from "../content/gear";
import { ITEM_NAMES } from "../content/item-names";
import type { ItemId } from "../content/items";
import { AREAS, mobsIn } from "../content/mobs";
import type { Mob, MobId } from "../content/mobs";
import { COMBAT_SKILL_IDS, SKILL_NAMES } from "../content/skills";
import type { Metal } from "../content/smithing";
import { fightPlanFor, isFight, isRunningFight, startRefusalForFight } from "../engine/engine";
import type { Save } from "../engine/engine";
import { EquipmentPanel } from "../equipment/equipment-panel";
import { SkillIcon } from "../icons/skill-icon";
import { LevelMeter } from "../skills/level-meter";
import { STRIP_TAB, TAB_STRIP } from "../tab-strip";
import { attackStyle } from "./combat-stats";
import { FightCard } from "./fight-card";
import { ItemPicker } from "./item-picker";

// An Area's tab, named for its Tier's metal.
const AREA_NAMES: Readonly<Record<Metal, string>> = {
  bronze: "Bronze",
  iron: "Iron",
  steel: "Steel",
  mithril: "Mithril",
  adamant: "Adamant",
  orichalcum: "Orichalcum",
  starmetal: "Starmetal",
};

type CombatPanelProps = {
  save: Save;
  onFight: (mob: MobId, food: FoodId, ammo: AmmoId | null) => void;
  onEquip: (item: ItemId, slot: EquipmentSlot) => void;
  onUnequip: (slot: EquipmentSlot) => void;
};

export function CombatPanel({ save, onFight, onEquip, onUnequip }: CombatPanelProps): JSX.Element {
  // Until the player picks, the Food and Ammunition are the running Fight's, else the weakest
  // held, read from the current Save so they are right once the Save has loaded.
  const [pickedFood, setPickedFood] = useState<FoodId | null>(null);

  const [pickedAmmo, setPickedAmmo] = useState<AmmoId | null>(null);

  const runningFight =
    save.activeAction !== null && isFight(save.activeAction) ? save.activeAction : null;

  const food = pickedFood ?? runningFight?.food ?? firstHeld(FOOD_IDS, save.items);

  // Only a bow or a staff fires Ammunition, and only its own style's: arrows or runes.
  const style = attackStyle(save.equipment);
  const ammunition = useMemo(() => ammunitionFor(style), [style]);

  const ammo =
    ammunition.length === 0
      ? null
      : ([pickedAmmo, runningFight?.ammo ?? null].find(
          (id): id is AmmoId => id !== null && firesIn(id, style),
        ) ?? firstHeld(ammunition, save.items));

  const foodOptions = useMemo(
    () =>
      FOOD_IDS.map((id) => ({
        value: id,
        label: `${ITEM_NAMES[id]} (heals ${FOOD_HEAL[id]}, ${save.items[id] ?? 0} held)`,
      })),
    [save.items],
  );

  const ammoOptions = useMemo(
    () =>
      ammunition.map((id) => ({
        value: id,
        label: `${ITEM_NAMES[id]} (${save.items[id] ?? 0} held)`,
      })),
    [ammunition, save.items],
  );

  const handleFight = useCallback(
    (mob: Mob) => {
      onFight(mob.id, food, ammo);
    },
    [ammo, food, onFight],
  );

  return (
    <div className="@container grid gap-4">
      <header className="grid gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <SkillIcon skill="melee" className="size-6 shrink-0" />
          Combat
        </h2>

        <div className="grid grid-cols-2 gap-x-4 gap-y-3 @lg:grid-cols-3 @2xl:grid-cols-5">
          {COMBAT_SKILL_IDS.map((skill) => (
            <div key={skill} className="grid gap-1">
              <span className="flex items-center gap-1 text-sm font-medium">
                <SkillIcon skill={skill} className="size-4 shrink-0" />
                {SKILL_NAMES[skill]}
              </span>

              <LevelMeter skill={skill} xp={save.xp[skill]} stacked />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-3 @xl:flex @xl:flex-wrap">
          <ItemPicker
            label="Food"
            value={food}
            options={foodOptions}
            isOption={isFoodId}
            onChange={setPickedFood}
          />

          {ammo === null ? null : (
            <ItemPicker
              label="Ammunition"
              value={ammo}
              options={ammoOptions}
              isOption={isAmmoId}
              onChange={setPickedAmmo}
            />
          )}
        </div>
      </header>

      <Tabs defaultValue="bronze" className="grid gap-3">
        <TabsList aria-label="Areas" className={TAB_STRIP}>
          {AREAS.map((area) => (
            <TabsTab key={area} value={area} className={`px-3 ${STRIP_TAB}`}>
              {AREA_NAMES[area]}
            </TabsTab>
          ))}
        </TabsList>

        {AREAS.map((area) => (
          <TabsPanel key={area} value={area} className="grid gap-3 @xl:grid-cols-2">
            {mobsIn(area).map((mob) => {
              const running = isRunningFight(save.activeAction, mob.id, food, ammo);

              return (
                <FightCard
                  key={mob.id}
                  mob={mob}
                  food={food}
                  ammo={ammo}
                  plan={fightPlanFor(save, mob.id, food)}
                  running={running}
                  refusal={running ? null : startRefusalForFight(save, mob.id, food, ammo)}
                  onFight={handleFight}
                />
              );
            })}
          </TabsPanel>
        ))}
      </Tabs>

      <EquipmentPanel save={save} onEquip={onEquip} onUnequip={onUnequip} />
    </div>
  );
}

// The weakest of these the player holds, so a new Fight burns the cheap ones first.
function firstHeld<Id extends ItemId>(ids: ReadonlyArray<Id>, items: Save["items"]): Id {
  const held = ids.find((id) => (items[id] ?? 0) > 0) ?? ids[0];

  if (held === undefined) {
    throw new Error("nothing to pick from");
  }

  return held;
}
