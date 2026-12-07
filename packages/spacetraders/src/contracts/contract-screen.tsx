import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import {
  acceptContractMutation,
  fulfillContractMutation,
  getContractOptions,
} from "@projects/spacetraders-api/query";
import type { Contract } from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { formatDeadline } from "../time/format-deadline";
import { STATUS_LABELS, allDelivered, contractStatus } from "./contract-labels";
import { DeliveryTerms } from "./delivery-terms";
import { useContractMutation } from "./use-contract-mutation";

function ContractActions({ contract }: { contract: Contract }): ReactElement {
  const { id: contractId } = contract;

  const accept = useContractMutation(contractId, acceptContractMutation());
  const fulfill = useContractMutation(contractId, fulfillContractMutation());

  const { mutate: acceptMutate } = accept;
  const { mutate: fulfillMutate } = fulfill;

  const onAccept = useCallback(() => {
    acceptMutate({ path: { contractId } });
  }, [acceptMutate, contractId]);

  const onFulfill = useCallback(() => {
    fulfillMutate({ path: { contractId } });
  }, [fulfillMutate, contractId]);

  const message = accept.errorMessage ?? fulfill.errorMessage;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        {contract.accepted ? null : (
          <Button type="button" size="sm" disabled={accept.isPending} onClick={onAccept}>
            Accept
          </Button>
        )}

        {contract.accepted && !contract.fulfilled ? (
          <Button
            type="button"
            size="sm"
            disabled={!allDelivered(contract) || fulfill.isPending}
            onClick={onFulfill}
          >
            Fulfil
          </Button>
        ) : null}
      </div>

      {message === undefined ? null : (
        <p role="alert" className="text-destructive text-xs">
          {message}
        </p>
      )}
    </div>
  );
}

export function ContractScreen({ contractId }: { contractId: string }): ReactElement {
  const contractQuery = useQuery(myQuery(getContractOptions({ path: { contractId } })));

  const { refetch } = contractQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const contract = contractQuery.data?.data;

  if (contract === undefined) {
    if (contractQuery.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load contract.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading contract...</p>;
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">
          {contract.factionSymbol} {contract.type}
        </h1>

        <p className="text-sm font-medium">{STATUS_LABELS[contractStatus(contract)]}</p>

        <p className="text-muted-foreground text-sm">
          Deadline {formatDeadline(contract.terms.deadline, { withTime: true })}, pays{" "}
          {contract.terms.payment.onAccepted} on accept and {contract.terms.payment.onFulfilled} on
          fulfil
        </p>
      </header>

      <DeliveryTerms contract={contract} />

      <ContractActions contract={contract} />
    </section>
  );
}
