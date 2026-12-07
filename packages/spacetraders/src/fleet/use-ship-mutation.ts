import { useState } from "react";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import type { DefaultError, UseMutateFunction, UseMutationOptions } from "@tanstack/react-query";

import {
  apiErrorMessage,
  getMyAgentQueryKey,
  getMyShipOptions,
  getMyShipQueryKey,
  getMyShipsQueryKey,
} from "@projects/spacetraders-api/query";
import type {
  Agent,
  Cooldown,
  GetMyAgentResponse,
  GetMyShipResponse,
  Ship,
  ShipCargo,
  ShipFuel,
  ShipNav,
} from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { ALL_SHIPS_KEY } from "./all-ships-query";

// What ship actions return: the parts of the ship they changed, and the agent when credits moved.
type ShipPatch = {
  nav?: ShipNav;
  fuel?: ShipFuel;
  cargo?: ShipCargo;
  cooldown?: Cooldown;
  agent?: Agent;
};

export type ShipMutation<TVariables> = {
  mutate: UseMutateFunction<unknown, DefaultError, TVariables>;
  reset: () => void;
  isPending: boolean;
  // The API's message for the last failure, for display next to the action; cleared once
  // the ship's status changes or another action on it succeeds.
  errorMessage: string | undefined;
};

// When a failure happened: the ship's status then, and the time.
type FailedAt = { status: string | undefined; at: number };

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
// into the ship's cache and its fleet-list entry (no refetch of the ship) and the returned agent
// into /my/agent; failure leaves the caches alone.
export function useShipMutation<TData extends { data: ShipPatch }, TVariables>(
  shipSymbol: string,
  mutation: UseMutationOptions<TData, DefaultError, TVariables>,
): ShipMutation<TVariables> {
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

      // The fleet list (pickers read it) shows the change before its refetch lands.
      client.setQueryData<Array<Ship>>(ALL_SHIPS_KEY, (old) =>
        old?.map((ship) => (ship.symbol === shipSymbol ? patchShip(ship, data) : ship)),
      );

      if (data.agent !== undefined) {
        client.setQueryData<GetMyAgentResponse>(getMyAgentQueryKey(), { data: data.agent });
      }

      void client.invalidateQueries({ queryKey: getMyShipsQueryKey() });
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
