import type { ReactElement } from "react";

import { Meter } from "@projects/core-ui/meter";
import type { Ship } from "@projects/spacetraders-api/query";

import { amountOf } from "./ship-labels";

type AmountMeterProps = { label: string; current: number; capacity: number };

function AmountMeter({ label, current, capacity }: AmountMeterProps): ReactElement {
  return (
    <div className="flex flex-col gap-1 text-xs">
      <div className="flex justify-between">
        <span className="text-muted-foreground">{label}</span>

        <span>{amountOf(current, capacity)}</span>
      </div>

      {/* A probe has no tank or hold: an empty bar, not a 0/0 division. */}
      <Meter aria-label={label} value={current} max={Math.max(capacity, 1)} />
    </div>
  );
}

export function ShipMeters({ ship }: { ship: Ship }): ReactElement {
  return (
    <div className="grid grid-cols-2 gap-4">
      <AmountMeter label="Fuel" current={ship.fuel.current} capacity={ship.fuel.capacity} />

      <AmountMeter label="Cargo" current={ship.cargo.units} capacity={ship.cargo.capacity} />
    </div>
  );
}
