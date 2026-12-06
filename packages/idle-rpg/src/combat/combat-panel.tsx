import { useCallback, useState } from "react";
import type { JSX } from "react";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@projects/core-ui/tabs";

import { FOOD_IDS } from "../content/food";
import type { FoodId } from "../content/food";
import type { EquipmentSlot } from "../content/gear";
import type { ItemId } from "../content/items";
import { MOBS } from "../content/mobs";
import type { Mob, MobId } from "../content/mobs";
import { COMBAT_SKILL_IDS, SKILL_NAMES } from "../content/skills";
import { fightPlanFor, isFight, isRunningFight, startRefusalForFight } from "../engine/engine";
import type { Save } from "../engine/engine";
import { EquipmentPanel } from "../equipment/equipment-panel";
import { SkillIcon } from "../icons/skill-icon";
import { LevelMeter } from "../skills/level-meter";
import { FightCard } from "./fight-card";
import { FoodPicker } from "./food-picker";

type CombatPanelProps = {
  save: Save;
  onFight: (mob: MobId, food: FoodId) => void;
  onEquip: (item: ItemId) => void;
  onUnequip: (slot: EquipmentSlot) => void;
};

export function CombatPanel({ save, onFight, onEquip, onUnequip }: CombatPanelProps): JSX.Element {
  // Until the player picks, the Food is the running Fight's, else the weakest one held,
  // read from the current Save so it is right once the Save has loaded.
  const [picked, setPicked] = useState<FoodId | null>(null);

  const runningFight =
    save.activeAction !== null && isFight(save.activeAction) ? save.activeAction : null;

  const food = picked ?? runningFight?.food ?? firstHeldFood(save.items);

  const handleFight = useCallback(
    (mob: Mob) => {
      onFight(mob.id, food);
    },
    [food, onFight],
  );

  return (
    <div className="grid gap-4">
      <header className="grid gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <SkillIcon skill="melee" className="size-6 shrink-0" />
          Combat
        </h2>

        <div className="grid gap-3 sm:grid-cols-3">
          {COMBAT_SKILL_IDS.map((skill) => (
            <div key={skill} className="grid gap-1">
              <span className="flex items-center gap-1 text-sm font-medium">
                <SkillIcon skill={skill} className="size-4 shrink-0" />
                {SKILL_NAMES[skill]}
              </span>

              <LevelMeter skill={skill} xp={save.xp[skill]} />
            </div>
          ))}
        </div>

        <FoodPicker food={food} items={save.items} onChange={setPicked} />
      </header>

      <Tabs defaultValue="bronze" className="grid gap-3">
        <TabsList aria-label="Areas">
          <TabsTab value="bronze" className="px-1.5">
            Bronze
          </TabsTab>
        </TabsList>

        <TabsPanel value="bronze" className="grid gap-3 sm:grid-cols-2">
          {MOBS.map((mob) => {
            const running = isRunningFight(save.activeAction, mob.id, food);

            return (
              <FightCard
                key={mob.id}
                mob={mob}
                food={food}
                plan={fightPlanFor(save, mob.id, food)}
                running={running}
                refusal={running ? null : startRefusalForFight(save, mob.id, food)}
                onFight={handleFight}
              />
            );
          })}
        </TabsPanel>
      </Tabs>

      <EquipmentPanel save={save} onEquip={onEquip} onUnequip={onUnequip} />
    </div>
  );
}

// The weakest Food the player holds, so a new Fight eats the cheap fish first.
function firstHeldFood(items: Save["items"]): FoodId {
  return FOOD_IDS.find((id) => (items[id] ?? 0) > 0) ?? "cooked-shrimp";
}
