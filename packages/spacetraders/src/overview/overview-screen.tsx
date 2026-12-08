import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import {
  apiErrorMessage,
  getMyAgentOptions,
  isSpaceTradersQueryKey,
} from "@projects/spacetraders-api/query";

import { allContractsQuery } from "../contracts/all-contracts-query";
import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";
import { systemOfWaypoint } from "../nav/system-of-waypoint";
import { myQuery } from "../session/reset";
import { defaultSessionStore } from "../session/session-store";
import { useServerStatus } from "../session/use-server-status";
import { useCountdown } from "../time/use-countdown";
import { CreditsChart } from "./credits-chart";
import { useRecordCredits } from "./use-record-credits";

const MIN_CHART_SAMPLES = 2;

function ContractLink({ id, label }: { id: string; label: string }): ReactElement {
  const path = useMemo((): StPath => ({ to: "contract", contractId: id }), [id]);

  return <StLink path={path}>{label}</StLink>;
}

export function OverviewScreen(): ReactElement {
  const client = useQueryClient();
  const store = defaultSessionStore();

  const agentQuery = useQuery(myQuery(getMyAgentOptions()));
  const contractsQuery = useQuery(allContractsQuery());

  const { nextReset } = useServerStatus();

  const countdown = useCountdown(nextReset, () => {
    void client.invalidateQueries({ predicate: (query) => isSpaceTradersQueryKey(query.queryKey) });
  });

  const agent = agentQuery.data?.data;

  useRecordCredits(agent?.symbol, agent?.credits, agentQuery.dataUpdatedAt);

  const { data: allSamples } = useLiveQuery(() => store.credits, [store]);

  const samples = useMemo(
    () => (allSamples ?? []).filter((sample) => sample.agentSymbol === agent?.symbol),
    [allSamples, agent?.symbol],
  );

  const contracts = (contractsQuery.data ?? []).filter(
    (contract) => contract.accepted && !contract.fulfilled,
  );

  const { refetch } = agentQuery;

  const retryAgent = useCallback(() => {
    void refetch();
  }, [refetch]);

  const hqPath = useMemo(
    (): StPath | undefined =>
      agent === undefined
        ? undefined
        : {
            to: "waypoint",
            systemSymbol: systemOfWaypoint(agent.headquarters),
            waypointSymbol: agent.headquarters,
          },
    [agent],
  );

  if (agent === undefined || hqPath === undefined) {
    if (agentQuery.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load your agent: {apiErrorMessage(agentQuery.error)}</p>

          <Button type="button" size="sm" onClick={retryAgent}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading agent...</p>;
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{agent.symbol}</h1>

        <p className="text-muted-foreground text-sm">
          HQ <StLink path={hqPath}>{agent.headquarters}</StLink>
        </p>
      </header>

      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-muted-foreground text-xs">Credits</dt>

          <dd className="text-lg font-medium">{agent.credits.toLocaleString("en-US")}</dd>
        </div>

        <div>
          <dt className="text-muted-foreground text-xs">Ships</dt>

          <dd className="text-lg font-medium">{agent.shipCount}</dd>
        </div>
      </dl>

      {samples.length >= MIN_CHART_SAMPLES ? (
        <CreditsChart samples={samples} />
      ) : (
        <p className="text-muted-foreground text-sm">Credits history starts now</p>
      )}

      <section aria-label="Active contracts" className="flex flex-col gap-2">
        <h2 className="text-sm font-medium">Active contracts</h2>

        {/* A failed background refetch keeps the contracts already loaded. */}
        {contractsQuery.isError && contractsQuery.data === undefined ? (
          <p role="alert" className="text-destructive text-sm">
            Could not load your contracts: {apiErrorMessage(contractsQuery.error)}
          </p>
        ) : contracts.length === 0 ? (
          <p className="text-muted-foreground text-sm">No active contracts</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {contracts.map((contract) => (
              <li key={contract.id}>
                <ContractLink
                  id={contract.id}
                  label={`${contract.type} for ${contract.factionSymbol}`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {nextReset === undefined ? null : (
        <p className="text-muted-foreground text-sm">Next reset in {countdown.label}</p>
      )}
    </section>
  );
}
