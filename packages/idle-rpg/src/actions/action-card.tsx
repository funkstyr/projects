import { useCallback, useId } from "react";
import type { JSX } from "react";

import { Button } from "@projects/core-ui/button";
import { Card, CardTitle } from "@projects/core-ui/card";
import { cn } from "@projects/core-ui/utils";

import type { Action, ItemStack } from "../content/action";
import { ITEM_NAMES } from "../content/item-names";
import type { Save, StartRefusal } from "../engine/engine";
import { formatSeconds } from "../format";
import { ActionIcon } from "../icons/item-icon";
import { LockIcon } from "../icons/lock-icon";
import { actionTitle } from "./action-title";
import { refusalLabel } from "./refusal-label";

type ActionCardProps = {
  action: Action;
  running: boolean;
  intervalMs: number;
  refusal: StartRefusal | null;
  // What the player holds, so each input shows how many are on hand.
  items: Save["items"];
  // A locked Action past the next unlock: one line, its name, Level and Start only.
  folded: boolean;
  onStart: (action: Action) => void;
};

const stackLabel = ({ item, count }: ItemStack): string => `${count} × ${ITEM_NAMES[item]}`;

// One Action: its name and Start on the first line, then what it turns into what, how long it
// takes and the XP it gives.
export function ActionCard({
  action,
  running,
  intervalMs,
  refusal,
  items,
  folded,
  onStart,
}: ActionCardProps): JSX.Element {
  const reasonId = useId();

  const handleStart = useCallback(() => {
    onStart(action);
  }, [action, onStart]);

  const locked = refusal?.kind === "level";

  return (
    <Card
      size="sm"
      className={cn(
        "flex-row items-start px-3 data-[size=sm]:gap-3",
        running && "ring-primary ring-2",
        locked && "bg-muted/40",
        folded && "data-[size=sm]:py-1.5",
      )}
    >
      <ActionIcon action={action} className={folded ? "size-6 shrink-0" : "size-8 shrink-0"} />

      <div className="grid min-w-0 flex-1 gap-0.5 self-center">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <CardTitle className={locked ? "text-muted-foreground" : undefined}>
            {actionTitle(action)}
          </CardTitle>

          {running ? <span className="text-primary text-xs font-medium">Running</span> : null}
        </div>

        {folded ? null : <Details action={action} intervalMs={intervalMs} items={items} />}

        {refusal === null ? null : <RefusalNote id={reasonId} refusal={refusal} />}
      </div>

      <div className="flex shrink-0 items-center gap-2 self-center">
        {locked ? <LockBadge level={refusal.level} /> : null}

        <Button
          type="button"
          size="sm"
          variant={locked ? "outline" : "default"}
          disabled={running || refusal !== null}
          focusableWhenDisabled
          aria-label={`Start ${action.name}`}
          aria-describedby={refusal === null ? undefined : reasonId}
          onClick={handleStart}
        >
          Start
        </Button>
      </div>
    </Card>
  );
}

type DetailsProps = {
  action: Action;
  intervalMs: number;
  items: Save["items"];
};

// What an Action turns into what, then how long it takes and the XP it gives.
function Details({ action, intervalMs, items }: DetailsProps): JSX.Element {
  return (
    <>
      <Recipe action={action} items={items} />

      <p className="text-muted-foreground tabular-nums">
        {formatSeconds(intervalMs)}
        {intervalMs < action.intervalMs ? " (Tool bonus)" : null} · {action.xp} XP
      </p>
    </>
  );
}

// Why Start is refused. The lock badge already shows a locked card's Level, so a Level's reason
// is for screen readers only.
function RefusalNote({ id, refusal }: { id: string; refusal: StartRefusal }): JSX.Element {
  return (
    <p
      id={id}
      className={
        refusal.kind === "level"
          ? "sr-only"
          : "text-xs font-medium text-amber-700 dark:text-amber-400"
      }
    >
      {refusalLabel(refusal)}
    </p>
  );
}

// The Level a locked Action needs, as a padlock badge (its reason names it to screen readers).
function LockBadge({ level }: { level: number }): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="bg-muted text-muted-foreground inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.65rem] font-semibold"
    >
      <LockIcon className="size-3" />
      Lv {level}
    </span>
  );
}

type RecipeProps = {
  action: Action;
  items: Save["items"];
};

// "1 × Copper ore (40 held) + 1 × Tin ore (33 held) → 2 × Bronze bar", or "Makes 1 × Copper
// ore" for an Action that gathers.
function Recipe({ action, items }: RecipeProps): JSX.Element {
  const outputs = action.outputs.map(stackLabel).join(", ");

  if (action.inputs.length === 0) {
    return <p>Makes {outputs}</p>;
  }

  return (
    <p>
      {action.inputs.map((input, index) => (
        <span key={input.item}>
          {index === 0 ? null : " + "}
          {stackLabel(input)}{" "}
          <span className="text-muted-foreground tabular-nums">
            ({items[input.item] ?? 0} held)
          </span>
        </span>
      ))}{" "}
      <span aria-hidden="true">→</span>
      <span className="sr-only">makes</span> {outputs}
    </p>
  );
}
