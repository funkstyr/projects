import { useState } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DefaultError, UseMutateFunction, UseMutationOptions } from "@tanstack/react-query";

import {
  apiErrorMessage,
  getMyAgentQueryKey,
  getMyShipOptions,
  getMyShipQueryKey,
  getWaypointQueryKey,
} from "@projects/spacetraders-api/query";
import type {
  Agent,
  Cooldown,
  GetMyAgentResponse,
  GetMyShipResponse,
  GetWaypointResponse,
  Ship,
  ShipCargo,
  ShipFuel,
  ShipNav,
  Waypoint,
} from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { ALL_SHIPS_KEY } from "./all-ships-query";
import { systemWaypointsKey } from "./system-waypoints-query";

// What ship actions return: the parts of the ship they changed, the agent when credits moved,
// and the waypoint when they changed it (Chart).
type ShipPatch = {
  nav?: ShipNav;
  fuel?: ShipFuel;
  cargo?: ShipCargo;
  cooldown?: Cooldown;
  agent?: Agent;
  waypoint?: Waypoint;
};

export type ShipMutation<TVariables, TData = unknown> = {
  mutate: UseMutateFunction<TData, DefaultError, TVariables>;
  reset: () => void;
  isPending: boolean;
  // The API's message for the last failure, for display next to the action; cleared once
  // the ship's status changes or another action on it succeeds.
  errorMessage: string | undefined;
};

// When a failure happened: the ship's status then, and the time.
type FailedAt = { status: string | undefined; at: number };

type QueryClient = ReturnType<typeof useQueryClient>;

// A changed waypoint replaces its own cache and its entry in the system's waypoint list.
function writeWaypoint(client: QueryClient, waypoint: Waypoint): void {
  const { systemSymbol, symbol: waypointSymbol } = waypoint;

  client.setQueryData<GetWaypointResponse>(
    getWaypointQueryKey({ path: { systemSymbol, waypointSymbol } }),
    { data: waypoint },
  );

  client.setQueryData<Array<Waypoint>>(systemWaypointsKey(systemSymbol), (old) =>
    old?.map((listed) => (listed.symbol === waypointSymbol ? waypoint : listed)),
  );
}

function patchShip(ship: Ship, patch: ShipPatch): Ship {
  return {
    ...ship,
    nav: patch.nav ?? ship.nav,
    fuel: patch.fuel ?? ship.fuel,
    cargo: patch.cargo ?? ship.cargo,
    cooldown: patch.cooldown ?? ship.cooldown,
  };
}

// Runs a generated ship mutation. Success writes the returned nav, fuel, cargo and cooldown
// into the ship's cache and its fleet-list entry (no refetch of the ship), the returned agent
// into /my/agent and a returned waypoint into its caches; failure leaves the caches alone.
export function useShipMutation<TData extends { data: ShipPatch }, TVariables>(
  shipSymbol: string,
  mutation: UseMutationOptions<TData, DefaultError, TVariables>,
): ShipMutation<TVariables, TData> {
  const client = useQueryClient();

  const shipKey = getMyShipQueryKey({ path: { shipSymbol } });
  const mutationKey = ["ship-action", shipSymbol];

  // Reads the cached ship (never fetches) to notice a status change.
  const { data: cached } = useQuery(
    myQuery(getMyShipOptions({ path: { shipSymbol } }), { enabled: false }),
  );

  const status = cached?.data.nav.status;

  const successes = useMutationState({
    filters: { mutationKey, status: "success" },
    select: (done) => done.state.submittedAt,
  });

  const [failedAt, setFailedAt] = useState<FailedAt | undefined>(undefined);

  const { mutate, reset, isPending, error } = useMutation({
    ...mutation,
    mutationKey,
    onSuccess: ({ data }) => {
      client.setQueryData<GetMyShipResponse>(shipKey, (old) =>
        old === undefined ? old : { data: patchShip(old.data, data) },
      );

      // The fleet list (pickers read it) gets the same patch; refetching it would re-read every page.
      client.setQueryData<Array<Ship>>(ALL_SHIPS_KEY, (old) =>
        old?.map((ship) => (ship.symbol === shipSymbol ? patchShip(ship, data) : ship)),
      );

      if (data.agent !== undefined) {
        client.setQueryData<GetMyAgentResponse>(getMyAgentQueryKey(), { data: data.agent });
      }

      if (data.waypoint !== undefined) {
        writeWaypoint(client, data.waypoint);
      }
    },
    onError: () => {
      const now = client.getQueryData<GetMyShipResponse>(shipKey)?.data.nav.status;

      setFailedAt({ status: now, at: Date.now() });
    },
  });

  const stale =
    failedAt !== undefined &&
    (failedAt.status !== status || successes.some((submitted) => submitted > failedAt.at));

  return {
    mutate,
    reset,
    isPending,
    errorMessage: error === null || stale ? undefined : apiErrorMessage(error),
  };
}
