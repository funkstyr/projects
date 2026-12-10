import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useQueries, useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import {
  apiErrorMessage,
  getSystemOptions,
  warpShipMutation,
} from "@projects/spacetraders-api/query";
import type { Ship, System } from "@projects/spacetraders-api/query";

import { defaultKnownSystems, systemsUnder } from "../galaxy/known-systems";
import { useSession } from "../session/use-session";
import { publicQuery, STATIC_STALE_MS } from "../ui/public-query";
import { systemWaypointsQuery } from "./system-waypoints-query";
import { useShipMutation } from "./use-ship-mutation";
import { warpItems } from "./warp-items";

type WarpSectionProps = {
  ship: Ship;
  // Whether the dialog is open: systems and waypoints load only then.
  open: boolean;
  onWarped: () => void;
};

// A system's details: public, cached for the hour; loaded once the dialog opens.
function systemQuery(systemSymbol: string, enabled: boolean) {
  return {
    ...publicQuery(getSystemOptions({ path: { systemSymbol } })),
    staleTime: STATIC_STALE_MS,
    enabled,
  };
}

type SystemResult = { data?: { data: System } | undefined };

// The loaded systems; module-level, so useQueries keeps the result while none change.
function loadedSystems(results: ReadonlyArray<SystemResult>): Array<System> {
  return results.flatMap((result) => (result.data === undefined ? [] : [result.data.data]));
}

// The navigate dialog's warp, for a ship with a warp drive: a known system (the Galaxy's, each
// with its estimated fuel and time; out of fuel range disabled), then the waypoint there to
// arrive at, since the API warps to a waypoint. The ship is then in transit, as after a navigate.
export function WarpSection({ ship, open, onWarped }: WarpSectionProps): ReactElement {
  const { symbol: shipSymbol } = ship;
  const { systemSymbol } = ship.nav;

  const resetDate = useSession().agent?.resetDate;

  const store = defaultKnownSystems();

  const { data: saved } = useLiveQuery(() => store.systems, [store]);

  const symbols = useMemo(() => {
    const known =
      resetDate === undefined ? [] : systemsUnder(saved ?? [], resetDate).map((row) => row.id);

    return [...new Set([systemSymbol, ...known])];
  }, [resetDate, saved, systemSymbol]);

  const systems = useQueries({
    queries: symbols.map((symbol) => systemQuery(symbol, open)),
    combine: loadedSystems,
  });

  const items = useMemo(
    () => warpItems(systems, systemSymbol, ship),
    [systems, systemSymbol, ship],
  );

  const [target, setTarget] = useState<string | null>(null);

  const [arrival, setArrival] = useState<string | null>(null);

  const chooseSystem = useCallback((next: string | null) => {
    setTarget(next);
    setArrival(null);
  }, []);

  const waypointsQuery = useQuery(systemWaypointsQuery(target ?? "", open && target !== null));

  const waypoints = useMemo(
    () =>
      (waypointsQuery.data ?? []).map((waypoint) => ({
        value: waypoint.symbol,
        label: `${waypoint.symbol} (${waypoint.type})`,
      })),
    [waypointsQuery.data],
  );

  const { mutate, isPending, errorMessage } = useShipMutation(shipSymbol, warpShipMutation());

  const warp = useCallback(() => {
    if (arrival === null) {
      return;
    }

    mutate({ path: { shipSymbol }, body: { waypointSymbol: arrival } }, { onSuccess: onWarped });
  }, [arrival, mutate, onWarped, shipSymbol]);

  return (
    <section aria-label="Warp" className="flex flex-col gap-2 border-t pt-3">
      <p className="text-muted-foreground text-xs">
        Warp to a system you know of. Fuel and time are estimates for the flight mode.
      </p>

      <Select items={items} value={target} onValueChange={chooseSystem}>
        <SelectTrigger aria-label="Warp to">
          <SelectValue placeholder={items.length === 0 ? "Loading..." : "Pick a system"} />
        </SelectTrigger>

        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value} disabled={item.disabled}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {target === null ? null : waypointsQuery.isError ? (
        <p role="alert" className="text-destructive text-xs">
          Could not load the waypoints of {target}. {apiErrorMessage(waypointsQuery.error)}
        </p>
      ) : (
        <Select items={waypoints} value={arrival} onValueChange={setArrival}>
          <SelectTrigger aria-label="Arrive at">
            <SelectValue
              placeholder={waypointsQuery.isPending ? "Loading..." : "Pick a waypoint"}
            />
          </SelectTrigger>

          <SelectContent>
            {waypoints.map((waypoint) => (
              <SelectItem key={waypoint.value} value={waypoint.value}>
                {waypoint.label}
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

      <div>
        <Button
          type="button"
          variant="outline"
          disabled={arrival === null || isPending}
          onClick={warp}
        >
          Warp
        </Button>
      </div>
    </section>
  );
}
