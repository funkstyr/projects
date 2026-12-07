import { useCallback, useState } from "react";
import type { JSX } from "react";

import { Button } from "@projects/core-ui/button";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@projects/core-ui/tabs";
import { useMediaQuery } from "@projects/core-ui/use-media-query";

import { ActiveActionBar } from "./active-action/active-action-bar";
import { AwaySummaryDialog } from "./away/away-summary-dialog";
import { CombatPanel } from "./combat/combat-panel";
import type { Action } from "./content/action";
import { ACTION_SKILL_IDS, COMBAT_SKILL_IDS, SKILL_NAMES } from "./content/skills";
import type { Save } from "./engine/engine";
import { BagIcon } from "./icons/bag-icon";
import { SkillIcon } from "./icons/skill-icon";
import { INVENTORY_HEADING_ID, InventoryPanel } from "./inventory/inventory-panel";
import { levelForXp } from "./progression/xp-curve";
import { SkillPanel } from "./skills/skill-panel";
import { getDefaultSaveStore } from "./store/save-store";
import type { SaveStore } from "./store/save-store";
import { STRIP_TAB, TAB_STRIP } from "./tab-strip";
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

  // A phone shows the Skills as one row that scrolls sideways; wider screens, as a column.
  const phone = useMediaQuery(PHONE);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-4 px-4 pt-4 pb-6 max-md:pb-0 sm:pt-6">
      {/* On a phone the Active Action docks at the bottom, in thumb reach, beside a jump to the
          Inventory (which a phone lays out last). */}
      <div className="max-md:bg-background/95 flex items-center gap-2 max-md:sticky max-md:bottom-0 max-md:z-30 max-md:order-last max-md:-mx-4 max-md:border-t max-md:px-4 max-md:pt-2 max-md:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-md:backdrop-blur">
        <ActiveActionBar
          activeAction={save.activeAction}
          save={save}
          stopReason={save.stopReason}
          onStop={stop}
        />

        <Button
          type="button"
          variant="outline"
          size="icon-lg"
          aria-label="Inventory"
          className="md:hidden"
          onClick={showInventory}
        >
          <BagIcon className="size-5" />
        </Button>
      </div>

      <Tabs
        defaultValue={ACTION_SKILL_IDS[0]}
        orientation={phone ? "horizontal" : "vertical"}
        className="grid gap-4 md:grid-cols-[12rem_1fr_14rem] md:gap-6"
      >
        <TabsList
          aria-label="Skills"
          className={`max-md:-mx-4 max-md:px-4 ${TAB_STRIP} md:flex-col md:border-r md:shadow-none`}
        >
          {ACTION_SKILL_IDS.map((skill) => (
            <TabsTab key={skill} value={skill} className={SKILL_TAB}>
              <SkillIcon skill={skill} className="size-4 shrink-0" />
              {SKILL_NAMES[skill]}
              <span className="text-muted-foreground tabular-nums">
                {" "}
                · Lv {levelForXp(save.xp[skill])}
              </span>
            </TabsTab>
          ))}

          <TabsTab value="combat" className={SKILL_TAB}>
            <SkillIcon skill="melee" className="size-4 shrink-0" />
            Combat
            <span className="text-muted-foreground tabular-nums"> · Lv {combatLevel(save.xp)}</span>
          </TabsTab>
        </TabsList>

        {ACTION_SKILL_IDS.map((skill) => (
          <TabsPanel key={skill} value={skill} className="min-w-0">
            <SkillPanel skill={skill} save={save} onStart={handleStart} />
          </TabsPanel>
        ))}

        <TabsPanel value="combat" className="min-w-0">
          <CombatPanel save={save} onFight={fight} onEquip={equip} onUnequip={unequip} />
        </TabsPanel>

        <InventoryPanel items={save.items} />
      </Tabs>

      {summary === null ? null : <AwaySummaryDialog summary={summary} onClose={dismissSummary} />}
    </div>
  );
}

// Below Tailwind's `md`, where the Skills list turns into a row.
const PHONE = "(max-width: 47.99rem)";

// A Skill tab: underlined in the phone's row, edged on the left in the wider column.
const SKILL_TAB = `flex items-center gap-1.5 text-left ${STRIP_TAB} md:gap-2 md:whitespace-normal md:border-b-0 md:border-l-2`;

// Scrolls the Inventory into view and moves focus to its heading, so a screen reader follows.
function showInventory(): void {
  const heading = document.getElementById(INVENTORY_HEADING_ID);

  heading?.scrollIntoView({ block: "start" });
  heading?.focus({ preventScroll: true });
}

// The Combat tab shows the highest Combat Skill Level.
function combatLevel(xp: Save["xp"]): number {
  return Math.max(...COMBAT_SKILL_IDS.map((skill) => levelForXp(xp[skill])));
}
