import { useCallback, useId } from "react";
import type { JSX } from "react";

import { Button } from "@projects/core-ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@projects/core-ui/card";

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
      <Card size="sm" className={running ? "ring-primary ring-2" : undefined}>
        <CardHeader>
          <CardTitle>
            <span id={nameId}>{mob.name}</span> · Lv {mob.level}
          </CardTitle>

          {running ? <span className="text-primary text-xs font-medium">Fighting</span> : null}
        </CardHeader>

        <CardContent className="grid gap-2">
          <div className="flex items-end justify-between gap-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
              <dt className="text-muted-foreground">Kill takes</dt>
              <dd>{formatSeconds(plan.killMs)}</dd>
              <dt className="text-muted-foreground">Eats</dt>
              <dd>
                {plan.foodPerKill} × {ITEM_NAMES[food]} per kill
              </dd>
              {ammo === null ? null : (
                <>
                  <dt className="text-muted-foreground">Fires</dt>
                  <dd>
                    {plan.ammoPerKill} × {ITEM_NAMES[ammo]} per kill
                  </dd>
                </>
              )}
              <dt className="text-muted-foreground">XP</dt>
              <dd>{mob.xp} per kill</dd>
            </dl>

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
          </div>

          {refusal === null ? null : (
            <p id={reasonId} className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {refusalLabel(refusal)}
            </p>
          )}
        </CardContent>
      </Card>
    </article>
  );
}
