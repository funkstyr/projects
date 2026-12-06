import { useCallback, useState } from "react";
import type { JSX } from "react";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@projects/core-ui/tabs";

import { ActiveActionBar } from "./active-action/active-action-bar";
import { AwaySummaryDialog } from "./away/away-summary-dialog";
import { CombatPanel } from "./combat/combat-panel";
import type { Action } from "./content/action";
import { ACTION_SKILL_IDS, COMBAT_SKILL_IDS, SKILL_NAMES } from "./content/skills";
import type { Save } from "./engine/engine";
import { SkillIcon } from "./icons/skill-icon";
import { InventoryPanel } from "./inventory/inventory-panel";
import { levelForXp } from "./progression/xp-curve";
import { SkillPanel } from "./skills/skill-panel";
import { getDefaultSaveStore } from "./store/save-store";
import type { SaveStore } from "./store/save-store";
import { useIdleGame } from "./use-idle-game";

type IdleRpgAppProps = {
  store?: SaveStore;
};

export function IdleRpgApp({ store }: IdleRpgAppProps): JSX.Element {
  const [saveStore] = useState(() => store ?? getDefaultSaveStore());

  const { save, start, fight, stop, equip, unequip, summary, dismissSummary } =
    useIdleGame(saveStore);

  const handleStart = useCallback(
    (action: Action) => {
      start(action.id);
    },
    [start],
  );

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 pt-4 pb-6 sm:pt-6">
      <ActiveActionBar
        activeAction={save.activeAction}
        save={save}
        stopReason={save.stopReason}
        onStop={stop}
      />

      <Tabs
        defaultValue={ACTION_SKILL_IDS[0]}
        orientation="vertical"
        className="grid gap-6 md:grid-cols-[12rem_1fr_14rem]"
      >
        <TabsList aria-label="Skills" className="flex-col border-b-0 md:border-r">
          {ACTION_SKILL_IDS.map((skill) => (
            <TabsTab
              key={skill}
              value={skill}
              className="flex items-center gap-2 border-b-0 border-l-2 text-left"
            >
              <SkillIcon skill={skill} className="size-4 shrink-0" />
              {SKILL_NAMES[skill]} · Lv {levelForXp(save.xp[skill])}
            </TabsTab>
          ))}

          <TabsTab
            value="combat"
            className="flex items-center gap-2 border-b-0 border-l-2 text-left"
          >
            <SkillIcon skill="melee" className="size-4 shrink-0" />
            Combat · Lv {combatLevel(save.xp)}
          </TabsTab>
        </TabsList>

        {ACTION_SKILL_IDS.map((skill) => (
          <TabsPanel key={skill} value={skill}>
            <SkillPanel skill={skill} save={save} onStart={handleStart} />
          </TabsPanel>
        ))}

        <TabsPanel value="combat">
          <CombatPanel save={save} onFight={fight} onEquip={equip} onUnequip={unequip} />
        </TabsPanel>

        <InventoryPanel items={save.items} />
      </Tabs>

      {summary === null ? null : <AwaySummaryDialog summary={summary} onClose={dismissSummary} />}
    </div>
  );
}

// The Combat tab shows the highest Combat Skill Level.
function combatLevel(xp: Save["xp"]): number {
  return Math.max(...COMBAT_SKILL_IDS.map((skill) => levelForXp(xp[skill])));
}
