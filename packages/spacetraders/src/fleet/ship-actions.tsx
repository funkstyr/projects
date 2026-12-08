import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import {
  dockShipMutation,
  extractResourcesMutation,
  orbitShipMutation,
  refuelShipMutation,
} from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { useCountdown } from "../time/use-countdown";
import { ActionButton } from "./action-button";
import { FlightModeSelect } from "./flight-mode-select";
import { NavigateDialog } from "./navigate-dialog";
import { actionBlock, shipCapabilities } from "./ship-capabilities";
import { useShipMutation } from "./use-ship-mutation";

const noop = (): void => undefined;

// Orbit when docked; Dock and Navigate in orbit; Refuel when docked. Extract only for a ship with
// a mining laser, disabled with its reason (ship-capabilities) when it can't run now.
export function ShipActions({ ship }: { ship: Ship }): ReactElement {
  const { symbol: shipSymbol } = ship;

  const vars = useMemo(() => ({ path: { shipSymbol } }), [shipSymbol]);

  const docked = ship.nav.status === "DOCKED";
  const inOrbit = ship.nav.status === "IN_ORBIT";

  const cooldown = useCountdown(ship.cooldown.expiration, noop);

  const orbit = useShipMutation(shipSymbol, orbitShipMutation());

  const dock = useShipMutation(shipSymbol, dockShipMutation());

  const extract = useShipMutation(shipSymbol, extractResourcesMutation());

  const refuel = useShipMutation(shipSymbol, refuelShipMutation());

  const canExtract = shipCapabilities(ship).includes("extract");

  const extractBlock = actionBlock(ship, "extract", !cooldown.done);

  const { mutate: orbitMutate } = orbit;

  const runOrbit = useCallback(() => orbitMutate(vars), [orbitMutate, vars]);

  const { mutate: dockMutate } = dock;

  const runDock = useCallback(() => dockMutate(vars), [dockMutate, vars]);

  const { mutate: extractMutate } = extract;

  const runExtract = useCallback(() => extractMutate(vars), [extractMutate, vars]);

  const { mutate: refuelMutate } = refuel;

  const runRefuel = useCallback(() => refuelMutate(vars), [refuelMutate, vars]);

  return (
    <section aria-label="Actions" className="flex flex-wrap items-start gap-2">
      <ActionButton
        disabled={!docked}
        pending={orbit.isPending}
        errorMessage={orbit.errorMessage}
        onClick={runOrbit}
      >
        Orbit
      </ActionButton>

      <ActionButton
        disabled={!inOrbit}
        pending={dock.isPending}
        errorMessage={dock.errorMessage}
        onClick={runDock}
      >
        Dock
      </ActionButton>

      <NavigateDialog ship={ship} disabled={!inOrbit} />

      {canExtract ? (
        <ActionButton
          disabled={extractBlock !== undefined}
          pending={extract.isPending}
          errorMessage={extract.errorMessage}
          reason={extractBlock}
          onClick={runExtract}
        >
          {cooldown.done ? "Extract" : `Extract (${cooldown.label})`}
        </ActionButton>
      ) : null}

      <ActionButton
        disabled={!docked}
        pending={refuel.isPending}
        errorMessage={refuel.errorMessage}
        onClick={runRefuel}
      >
        Refuel
      </ActionButton>

      <FlightModeSelect ship={ship} />
    </section>
  );
}
