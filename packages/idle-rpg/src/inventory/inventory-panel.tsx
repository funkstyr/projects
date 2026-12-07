import type { JSX } from "react";

import { Meter } from "@projects/core-ui/meter";
import { cn } from "@projects/core-ui/utils";

import { ITEM_NAMES } from "../content/item-names";
import { ITEM_IDS } from "../content/items";
import { isTool } from "../content/tools";
import type { Save } from "../engine/engine";
import { ItemIcon } from "../icons/item-icon";

// The Inventory's heading, which a phone's Inventory button scrolls to and focuses.
export const INVENTORY_HEADING_ID = "idle-rpg-inventory";

const countLabel = (count: number): string => `${count}`;

type InventoryPanelProps = {
  items: Save["items"];
  className?: string;
};

export function InventoryPanel({ items, className }: InventoryPanelProps): JSX.Element {
  const held = ITEM_IDS.filter((item) => (items[item] ?? 0) > 0);

  return (
    <section
      aria-labelledby={INVENTORY_HEADING_ID}
      // Focusable, so a keyboard can scroll it where it scrolls on its own (the lg column; axe:
      // scrollable-region-focusable).
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region must be focusable
      tabIndex={0}
      className={cn(
        "focus-visible:ring-ring/50 grid content-start gap-2 outline-none focus-visible:ring-2",
        className,
      )}
    >
      <h2
        id={INVENTORY_HEADING_ID}
        tabIndex={-1}
        className="scroll-mt-20 text-sm font-semibold outline-none"
      >
        Inventory
      </h2>

      {held.length === 0 ? (
        <p className="text-muted-foreground text-xs">Nothing yet.</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-1.5 max-lg:pb-2">
          {held.map((item) => {
            const count = items[item] ?? 0;

            return (
              <li key={item}>
                <Meter
                  aria-label={`${ITEM_NAMES[item]} in inventory`}
                  value={count}
                  max={count}
                  getValueLabel={countLabel}
                  className="border-border flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 text-xs"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <ItemIcon item={item} className="size-4 shrink-0" />
                    <span className="truncate">{ITEM_NAMES[item]}</span>

                    {isTool(item) ? (
                      <span className="bg-primary/10 text-primary shrink-0 rounded px-1 text-[0.65rem] font-medium uppercase">
                        Tool
                      </span>
                    ) : null}
                  </span>

                  <span className="font-semibold tabular-nums">{count}</span>
                </Meter>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
