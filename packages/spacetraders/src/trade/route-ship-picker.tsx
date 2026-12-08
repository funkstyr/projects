import { useMemo } from "react";
import type { ReactElement } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import type { Ship } from "@projects/spacetraders-api/query";

import { freeCargo } from "../fleet/free-cargo";

type RouteShipPickerProps = {
  ships: ReadonlyArray<Ship>;
  value: string | null;
  onChange: (shipSymbol: string | null) => void;
};

// The ship whose free cargo sizes each route's trip.
export function RouteShipPicker({ ships, value, onChange }: RouteShipPickerProps): ReactElement {
  const items = useMemo(
    () =>
      ships.map((ship) => ({
        value: ship.symbol,
        label: `${ship.symbol} · ${freeCargo(ship)} free`,
      })),
    [ships],
  );

  return (
    <div className="w-72 max-w-full">
      <Select items={items} value={value} onValueChange={onChange}>
        <SelectTrigger aria-label="Ship for the trip">
          <SelectValue />
        </SelectTrigger>

        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
