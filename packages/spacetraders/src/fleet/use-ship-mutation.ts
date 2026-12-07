import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { DefaultError, UseMutateFunction, UseMutationOptions } from "@tanstack/react-query";

import {
  apiErrorMessage,
  getMyAgentQueryKey,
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
  isPending: boolean;
  // The API's message for the last failure, for display next to the action.
  errorMessage: string | undefined;
};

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
// into the ship's cache (no refetch) and the returned agent into /my/agent; failure leaves
// the cache alone.
export function useShipMutation<TData extends { data: ShipPatch }, TVariables>(
  shipSymbol: string,
  mutation: UseMutationOptions<TData, DefaultError, TVariables>,
): ShipMutation<TVariables> {
  const client = useQueryClient();

  const { mutate, isPending, error } = useMutation({
    ...mutation,
    onSuccess: ({ data }) => {
      client.setQueryData<GetMyShipResponse>(
        getMyShipQueryKey({ path: { shipSymbol } }),
        (cached) => (cached === undefined ? cached : { data: patchShip(cached.data, data) }),
      );

      if (data.agent !== undefined) {
        client.setQueryData<GetMyAgentResponse>(getMyAgentQueryKey(), { data: data.agent });
      }

      void client.invalidateQueries({ queryKey: getMyShipsQueryKey() });
    },
  });

  return {
    mutate,
    isPending,
    errorMessage: error === null ? undefined : apiErrorMessage(error),
  };
}
