import { useState } from "react";
import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import type { DefaultError, UseMutateFunction, UseMutationOptions } from "@tanstack/react-query";

import {
  apiErrorMessage,
  getContractQueryKey,
  getContractsQueryKey,
  getMyAgentQueryKey,
  getMyShipQueryKey,
  getMyShipsQueryKey,
} from "@projects/spacetraders-api/query";
import type {
  Agent,
  Contract,
  GetContractResponse,
  GetContractsResponse,
  GetMyAgentResponse,
  GetMyShipResponse,
  Ship,
  ShipCargo,
} from "@projects/spacetraders-api/query";

import { ALL_SHIPS_KEY } from "../fleet/all-ships-query";
import { ALL_CONTRACTS_KEY } from "./all-contracts-query";

// What contract actions return: the contract, plus the agent when credits moved and the ship's
// cargo when goods left it.
type ContractResult = { contract: Contract; agent?: Agent; cargo?: ShipCargo };

export type ContractMutation<TVariables> = {
  mutate: UseMutateFunction<unknown, DefaultError, TVariables>;
  isPending: boolean;
  // The API's message for the last failure, cleared once another action on the contract succeeds.
  errorMessage: string | undefined;
};

function replaceContract(list: Array<Contract> | undefined, next: Contract) {
  return list?.map((contract) => (contract.id === next.id ? next : contract));
}

// Runs a generated contract mutation. Success writes the returned contract into its caches,
// the agent into /my/agent and the cargo into the delivering ship (no refetch of those);
// failure leaves the caches alone.
export function useContractMutation<
  TData extends { data: ContractResult },
  TVariables extends { body?: { shipSymbol?: string } },
>(
  contractId: string,
  mutation: UseMutationOptions<TData, DefaultError, TVariables>,
): ContractMutation<TVariables> {
  const client = useQueryClient();

  const mutationKey = ["contract-action", contractId];

  const successes = useMutationState({
    filters: { mutationKey, status: "success" },
    select: (done) => done.state.submittedAt,
  });

  const [failedAt, setFailedAt] = useState<number | undefined>(undefined);

  const { mutate, isPending, error } = useMutation({
    ...mutation,
    mutationKey,
    onSuccess: ({ data }, variables) => {
      const { contract, agent, cargo } = data;

      client.setQueryData<GetContractResponse>(getContractQueryKey({ path: { contractId } }), {
        data: contract,
      });
      client.setQueryData<GetContractsResponse>(getContractsQueryKey(), (old) =>
        old === undefined ? old : { ...old, data: replaceContract(old.data, contract) ?? [] },
      );
      client.setQueryData<Array<Contract>>(ALL_CONTRACTS_KEY, (old) =>
        replaceContract(old, contract),
      );

      if (agent !== undefined) {
        client.setQueryData<GetMyAgentResponse>(getMyAgentQueryKey(), { data: agent });
      }

      const shipSymbol = variables.body?.shipSymbol;

      if (cargo !== undefined && shipSymbol !== undefined) {
        client.setQueryData<GetMyShipResponse>(getMyShipQueryKey({ path: { shipSymbol } }), (old) =>
          old === undefined ? old : { data: { ...old.data, cargo } },
        );
        client.setQueryData<Array<Ship>>(ALL_SHIPS_KEY, (old) =>
          old?.map((ship) => (ship.symbol === shipSymbol ? { ...ship, cargo } : ship)),
        );
        void client.invalidateQueries({ queryKey: getMyShipsQueryKey() });
      }
    },
    onError: () => {
      setFailedAt(Date.now());
    },
  });

  const stale = failedAt !== undefined && successes.some((submitted) => submitted > failedAt);

  return {
    mutate,
    isPending,
    errorMessage: error === null || stale ? undefined : apiErrorMessage(error),
  };
}
