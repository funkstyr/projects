import { useCallback } from "react";
import type { ReactElement } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import { patchShipNavMutation } from "@projects/spacetraders-api/query";
import type { Ship, ShipNavFlightMode } from "@projects/spacetraders-api/query";

import { useShipMutation } from "./use-ship-mutation";

const MODES: Array<{ value: ShipNavFlightMode; label: string }> = [
  { value: "CRUISE", label: "Cruise" },
  { value: "BURN", label: "Burn" },
  { value: "DRIFT", label: "Drift" },
  { value: "STEALTH", label: "Stealth" },
];

function isFlightMode(value: string | null): value is ShipNavFlightMode {
  return MODES.some((mode) => mode.value === value);
}

export function FlightModeSelect({ ship }: { ship: Ship }): ReactElement {
  const { symbol: shipSymbol } = ship;

  const { mutate, isPending, errorMessage } = useShipMutation(shipSymbol, patchShipNavMutation());

  const pick = useCallback(
    (next: string | null) => {
      if (isFlightMode(next)) {
        mutate({ path: { shipSymbol }, body: { flightMode: next } });
      }
    },
    [mutate, shipSymbol],
  );

  return (
    <div className="flex w-32 flex-col gap-1">
      <Select items={MODES} value={ship.nav.flightMode} disabled={isPending} onValueChange={pick}>
        <SelectTrigger aria-label="Flight mode">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          {MODES.map((mode) => (
            <SelectItem key={mode.value} value={mode.value}>
              {mode.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {errorMessage === undefined ? null : (
        <p role="alert" className="text-destructive text-xs">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
