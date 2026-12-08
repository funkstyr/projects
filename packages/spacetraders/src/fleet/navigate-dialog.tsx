import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@projects/core-ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import { navigateShipMutation } from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { systemWaypointsQuery } from "./system-waypoints-query";
import { useShipMutation } from "./use-ship-mutation";

type NavigateDialogProps = {
  ship: Ship;
  disabled: boolean;
  // The trigger's text (default "Navigate").
  label?: string;
  // The waypoint chosen each time the dialog opens (a trade route's market); none by default.
  preset?: string;
};

// Pick a waypoint in the ship's current system and fly there.
export function NavigateDialog({
  ship,
  disabled,
  label = "Navigate",
  preset,
}: NavigateDialogProps): ReactElement {
  const { symbol: shipSymbol } = ship;
  const { systemSymbol, waypointSymbol } = ship.nav;

  const [open, setOpen] = useState(false);

  const [destination, setDestination] = useState<string | null>(preset ?? null);

  const waypointsQuery = useQuery(systemWaypointsQuery(systemSymbol, open));

  const items = useMemo(
    () =>
      (waypointsQuery.data ?? [])
        .filter((waypoint) => waypoint.symbol !== waypointSymbol)
        .map((waypoint) => ({
          value: waypoint.symbol,
          label: `${waypoint.symbol} (${waypoint.type})`,
        })),
    [waypointsQuery.data, waypointSymbol],
  );

  const { mutate, reset, isPending, errorMessage } = useShipMutation(
    shipSymbol,
    navigateShipMutation(),
  );

  // A new attempt starts clean: no error left from the last time the dialog was open, and the
  // preset (if any) chosen again.
  const changeOpen = useCallback(
    (next: boolean) => {
      if (next) {
        reset();
        setDestination(preset ?? null);
      }

      setOpen(next);
    },
    [preset, reset],
  );

  const go = useCallback(() => {
    if (destination === null) {
      return;
    }

    mutate(
      { path: { shipSymbol }, body: { waypointSymbol: destination } },
      { onSuccess: () => setOpen(false) },
    );
  }, [destination, mutate, shipSymbol]);

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger size="sm" disabled={disabled}>
        {label}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Navigate {shipSymbol}</DialogTitle>

          <DialogDescription>Fly to another waypoint in {systemSymbol}.</DialogDescription>
        </DialogHeader>

        {waypointsQuery.isError ? (
          <p role="alert" className="text-destructive text-xs">
            Could not load the waypoints of {systemSymbol}.
          </p>
        ) : (
          <Select items={items} value={destination} onValueChange={setDestination}>
            <SelectTrigger aria-label="Destination">
              <SelectValue
                placeholder={waypointsQuery.isPending ? "Loading..." : "Pick a waypoint"}
              />
            </SelectTrigger>

            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {errorMessage === undefined ? null : (
          <p role="alert" className="text-destructive text-xs">
            {errorMessage}
          </p>
        )}

        <DialogFooter>
          <Button type="button" disabled={destination === null || isPending} onClick={go}>
            Go
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
