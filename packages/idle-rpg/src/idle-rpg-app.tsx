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
    <div className="mx-auto grid w-full max-w-7xl px-4 pt-4 pb-6 max-lg:pb-0 sm:pt-6">
      <Tabs
        defaultValue={ACTION_SKILL_IDS[0]}
        orientation={phone ? "horizontal" : "vertical"}
        className="grid gap-4 md:grid-cols-[12rem_1fr] md:gap-6 lg:grid-cols-[12rem_1fr_17rem]"
      >
        {/* Pinned from md, and capped to the screen between the site header and (below lg) the
            dock, scrolling when a short screen (a phone on its side) can't show every Skill. */}
        <TabsList
          aria-label="Skills"
          className={`max-md:-mx-4 max-md:px-4 ${TAB_STRIP} md:sticky md:top-20 md:max-h-[calc(100dvh-10rem)] md:flex-col md:self-start md:overflow-x-hidden md:overflow-y-auto md:border-r md:shadow-none lg:max-h-[calc(100dvh-6rem)]`}
        >
          {ACTION_SKILL_IDS.map((skill) => (
            <TabsTab key={skill} value={skill} className={SKILL_TAB}>
              <SkillIcon skill={skill} className="size-4 shrink-0" />
              {SKILL_NAMES[skill]}
              <span className={SKILL_LEVEL}> · Lv {levelForXp(save.xp[skill])}</span>
            </TabsTab>
          ))}

          <TabsTab value="combat" className={SKILL_TAB}>
            <SkillIcon skill="melee" className="size-4 shrink-0" />
            Combat
            <span className={SKILL_LEVEL}> · Lv {combatLevel(save.xp)}</span>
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

        {/* From lg up, the Active Action and the Inventory share a sticky right column. Below it
            this box steps aside (`contents`): the Inventory follows the Skill's panel, and the
            Active Action docks at the bottom of the screen, in thumb reach, beside a jump to the
            Inventory. */}
        <aside
          aria-label="Activity and Inventory"
          className="max-lg:contents lg:sticky lg:top-20 lg:col-start-3 lg:row-start-1 lg:flex lg:max-h-[calc(100dvh-6rem)] lg:flex-col lg:gap-4 lg:self-start"
        >
          <div className="max-lg:bg-background/95 flex items-center gap-2 max-lg:sticky max-lg:bottom-0 max-lg:z-30 max-lg:order-last max-lg:col-span-full max-lg:-mx-4 max-lg:border-t max-lg:px-4 max-lg:pt-2 max-lg:pb-[max(0.5rem,env(safe-area-inset-bottom))] max-lg:backdrop-blur">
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
              className="lg:hidden"
              onClick={showInventory}
            >
              <BagIcon className="size-5" />
            </Button>
          </div>

          <InventoryPanel
            items={save.items}
            className="md:col-start-2 lg:min-h-0 lg:overflow-y-auto lg:pr-1"
          />
        </aside>
      </Tabs>

      {summary === null ? null : <AwaySummaryDialog summary={summary} onClose={dismissSummary} />}
    </div>
  );
}

// Below Tailwind's `md`, where the Skills list turns into a row.
const PHONE = "(max-width: 47.99rem)";

// A Skill tab: underlined in the phone's row, edged on the left in the wider column.
const SKILL_TAB = `flex items-center gap-1.5 text-left ${STRIP_TAB} md:gap-2 md:border-b-0 md:border-l-2 md:px-3`;

// A Skill tab's Level, kept whole and pushed to the column's right edge.
const SKILL_LEVEL = "text-muted-foreground whitespace-nowrap tabular-nums md:ml-auto";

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
