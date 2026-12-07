import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import type { Contract } from "@projects/spacetraders-api/query";

import { href } from "../nav/paths";
import { formatDeadline } from "../time/format-deadline";
import { DataTable } from "../ui/data-table";
import type { Filter } from "../ui/data-table";
import { columnHelper } from "../ui/table-features";
import { allContractsQuery } from "./all-contracts-query";
import { STATUS_LABELS, contractStatus } from "./contract-labels";

const helper = columnHelper<Contract>();

const COLUMNS = [
  helper.accessor("factionSymbol", { header: "Faction" }),
  helper.accessor("type", { header: "Type" }),
  // Sorted by the ISO deadline, shown as the local date.
  helper.accessor((contract) => contract.terms.deadline, {
    id: "deadline",
    header: "Deadline",
    cell: (info) => formatDeadline(info.getValue()),
  }),
  helper.accessor(
    (contract) => `${contract.terms.payment.onAccepted} / ${contract.terms.payment.onFulfilled}`,
    { id: "payment", header: "Payment (accept / fulfil)" },
  ),
  helper.accessor((contract) => STATUS_LABELS[contractStatus(contract)], {
    id: "status",
    header: "Status",
  }),
];

const FILTERS: Array<Filter<Contract>> = [
  {
    id: "status",
    label: "Status",
    options: Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
    match: (contract, value) => contractStatus(contract) === value,
  },
];

function contractHref(contract: Contract): string {
  return href({ to: "contract", contractId: contract.id });
}

export function ContractsScreen(): ReactElement {
  const contractsQuery = useQuery(allContractsQuery());

  const { refetch } = contractsQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const contracts = contractsQuery.data;

  if (contracts === undefined) {
    if (contractsQuery.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load your contracts.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading contracts...</p>;
  }

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Contracts</h1>

      <DataTable
        data={contracts}
        columns={COLUMNS}
        emptyText="No contracts"
        getRowHref={contractHref}
        filters={FILTERS}
      />
    </section>
  );
}
