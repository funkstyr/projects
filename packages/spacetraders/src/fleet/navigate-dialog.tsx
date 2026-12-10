import { useCallback, useId, useMemo, useState } from "react";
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
import { apiErrorMessage, navigateShipMutation } from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { destinationItems } from "./destination-items";
import { FlightModeSelect } from "./flight-mode-select";
import { atJumpGate } from "./jump-block";
import { JumpSection } from "./jump-section";
import { systemWaypointsQuery } from "./system-waypoints-query";
import { useShipMutation } from "./use-ship-mutation";
import { canWarp } from "./warp-items";
import { WarpSection } from "./warp-section";

type NavigateDialogProps = {
  ship: Ship;
  disabled: boolean;
  // The trigger's text (default "Navigate").
  label?: string;
  // The waypoint chosen each time the dialog opens (a trade route's market); none by default.
  preset?: string;
};

// Pick a waypoint in the ship's current system and fly there, each with its estimated fuel and
// time in the ship's flight mode (changeable here); one the tank can't cover is disabled. At a
// jump gate, it also offers a jump to the systems the gate connects to; with a warp drive, a warp
// to a known system.
export function NavigateDialog({
  ship,
  disabled,
  label = "Navigate",
  preset,
}: NavigateDialogProps): ReactElement {
  const { symbol: shipSymbol } = ship;
  const { systemSymbol } = ship.nav;

  const [open, setOpen] = useState(false);

  const [destination, setDestination] = useState<string | null>(preset ?? null);

  const waypointsQuery = useQuery(systemWaypointsQuery(systemSymbol, open));

  // Recomputed when the ship changes: a new flight mode or fuel level changes every estimate.
  const items = useMemo(
    () => destinationItems(waypointsQuery.data ?? [], ship),
    [waypointsQuery.data, ship],
  );

  // The chosen waypoint became too far for the tank (a costlier flight mode, or a preset).
  const unaffordable = items.some((item) => item.value === destination && item.disabled);

  const reasonId = useId();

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

  const close = useCallback(() => setOpen(false), []);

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

          <DialogDescription>
            Fly to another waypoint in {systemSymbol}. Fuel and time are estimates for the flight
            mode; the ship shows the real figures once it flies.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1">
          <p className="text-xs font-medium" aria-hidden="true">
            Flight mode
          </p>

          <FlightModeSelect ship={ship} />
        </div>

        {waypointsQuery.isError ? (
          <p role="alert" className="text-destructive text-xs">
            Could not load the waypoints of {systemSymbol}. {apiErrorMessage(waypointsQuery.error)}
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
                <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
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
          <Button
            type="button"
            disabled={destination === null || unaffordable || isPending}
            aria-describedby={unaffordable ? reasonId : undefined}
            onClick={go}
          >
            Go
          </Button>

          {unaffordable ? (
            <p id={reasonId} className="text-muted-foreground text-xs">
              Not enough fuel
            </p>
          ) : null}
        </DialogFooter>

        {atJumpGate(ship) ? <JumpSection ship={ship} open={open} onJumped={close} /> : null}

        {canWarp(ship) ? <WarpSection ship={ship} open={open} onWarped={close} /> : null}
      </DialogContent>
    </Dialog>
  );
}
