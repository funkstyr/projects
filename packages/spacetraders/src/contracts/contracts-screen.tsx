import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import type { Contract } from "@projects/spacetraders-api/query";

import { href } from "../nav/paths";
import { formatDeadline } from "../time/format-deadline";
import { DataTable } from "../ui/data-table";
import type { Facet } from "../ui/data-table";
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

function statusLabel(status: string): string {
  return Object.entries(STATUS_LABELS).find(([value]) => value === status)?.[1] ?? status;
}

const FACETS: ReadonlyArray<Facet<Contract>> = [
  {
    id: "status",
    label: "Status",
    values: (contract) => [contractStatus(contract)],
    valueLabel: statusLabel,
  },
  { id: "type", label: "Type", values: (contract) => [contract.type] },
  { id: "faction", label: "Faction", values: (contract) => [contract.factionSymbol] },
];

// What the search box matches: faction, type, status, and the goods and destinations to deliver.
function contractSearch(contract: Contract): ReadonlyArray<string> {
  return [
    contract.factionSymbol,
    contract.type,
    STATUS_LABELS[contractStatus(contract)],
    ...(contract.terms.deliver ?? []).flatMap((good) => [good.tradeSymbol, good.destinationSymbol]),
  ];
}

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
        name="contracts"
        urlKey="contracts"
        search={contractSearch}
        facets={FACETS}
      />
    </section>
  );
}
