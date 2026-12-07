import { useCallback, useState } from "react";
import type { ReactElement } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { getAgentsOptions } from "@projects/spacetraders-api/query";
import type { Agent } from "@projects/spacetraders-api/query";

import { href } from "../nav/paths";
import { DataTable } from "../ui/data-table";
import { publicQuery } from "../ui/public-query";
import { columnHelper } from "../ui/table-features";
import { HqLink } from "./hq-link";
import { LeaderboardChart } from "./leaderboard-chart";

const PAGE_SIZE = 20;

const helper = columnHelper<Agent>();

const COLUMNS = [
  helper.accessor("symbol", { header: "Symbol" }),
  helper.accessor("startingFaction", { header: "Faction" }),
  helper.accessor("headquarters", {
    header: "HQ",
    cell: (info) => <HqLink waypointSymbol={info.getValue()} />,
  }),
  helper.accessor("credits", {
    header: "Credits",
    cell: (info) => info.getValue().toLocaleString("en-US"),
  }),
  helper.accessor("shipCount", { header: "Ships" }),
];

function rowHref(agent: Agent): string {
  return href({ to: "agent", agentSymbol: agent.symbol });
}

// The server's leaderboard chart, then every agent, one server page at a time.
export function AgentsScreen(): ReactElement {
  const [page, setPage] = useState(1);

  const agentsQuery = useQuery({
    ...publicQuery(getAgentsOptions({ query: { page, limit: PAGE_SIZE } })),
    placeholderData: keepPreviousData,
  });

  const previous = useCallback(() => setPage((current) => Math.max(1, current - 1)), []);

  const next = useCallback(() => setPage((current) => current + 1), []);

  const { refetch } = agentsQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const response = agentsQuery.data;
  const total = response?.meta.total ?? 0;

  // While the next page loads the table still shows the last one: no paging until it lands.
  const loading = agentsQuery.isPlaceholderData;

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-xl font-semibold">Agents</h1>

      <LeaderboardChart />

      {agentsQuery.isError ? (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load the agents.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      ) : null}

      {response === undefined ? (
        <p className="text-muted-foreground text-xs">Loading agents...</p>
      ) : (
        <DataTable
          data={response.data}
          columns={COLUMNS}
          emptyText="No agents"
          getRowHref={rowHref}
        />
      )}

      <div className="flex items-center gap-2 text-xs">
        <Button type="button" size="sm" disabled={loading || page <= 1} onClick={previous}>
          Previous
        </Button>

        <span>Page {page}</span>

        <Button
          type="button"
          size="sm"
          disabled={loading || page * PAGE_SIZE >= total}
          onClick={next}
        >
          Next
        </Button>
      </div>
    </section>
  );
}
