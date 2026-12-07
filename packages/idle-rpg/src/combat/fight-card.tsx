import { useCallback, useId } from "react";
import type { JSX } from "react";

import { Button } from "@projects/core-ui/button";
import { Card, CardTitle } from "@projects/core-ui/card";
import { cn } from "@projects/core-ui/utils";

import { refusalLabel } from "../actions/refusal-label";
import type { AmmoId } from "../content/ammunition";
import type { FoodId } from "../content/food";
import { ITEM_NAMES } from "../content/item-names";
import type { Mob } from "../content/mobs";
import type { StartRefusal } from "../engine/engine";
import { formatSeconds } from "../format";
import type { FightPlan } from "./fight-math";

type FightCardProps = {
  mob: Mob;
  food: FoodId;
  // The Ammunition the Fight fires, or null for Melee.
  ammo: AmmoId | null;
  plan: FightPlan;
  running: boolean;
  refusal: StartRefusal | null;
  onFight: (mob: Mob) => void;
};

export function FightCard({
  mob,
  food,
  ammo,
  plan,
  running,
  refusal,
  onFight,
}: FightCardProps): JSX.Element {
  const reasonId = useId();

  const nameId = useId();

  const handleFight = useCallback(() => {
    onFight(mob);
  }, [mob, onFight]);

  return (
    <article aria-labelledby={nameId} className="grid">
      <Card
        size="sm"
        className={cn(
          "flex-row items-center px-3 data-[size=sm]:gap-3",
          running && "ring-primary ring-2",
        )}
      >
        <div className="grid min-w-0 flex-1 gap-0.5">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <CardTitle>
              <span id={nameId}>{mob.name}</span> · Lv {mob.level}
            </CardTitle>

            {running ? <span className="text-primary text-xs font-medium">Fighting</span> : null}
          </div>

          <p className="text-muted-foreground tabular-nums">
            Kills in <span className="text-foreground">{formatSeconds(plan.killMs)}</span> ·{" "}
            {mob.xp} XP each
          </p>

          <p>
            <span className="text-muted-foreground">Eats </span>
            <span>
              {plan.foodPerKill} × {ITEM_NAMES[food]} per kill
            </span>
          </p>

          {ammo === null ? null : (
            <p>
              <span className="text-muted-foreground">Fires </span>
              <span>
                {plan.ammoPerKill} × {ITEM_NAMES[ammo]} per kill
              </span>
            </p>
          )}

          {refusal === null ? null : (
            <p id={reasonId} className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {refusalLabel(refusal)}
            </p>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          disabled={running || refusal !== null}
          focusableWhenDisabled
          aria-label={`Fight ${mob.name}`}
          aria-describedby={refusal === null ? undefined : reasonId}
          onClick={handleFight}
        >
          Fight
        </Button>
      </Card>
    </article>
  );
}
