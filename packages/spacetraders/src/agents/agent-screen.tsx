import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { getAgentOptions } from "@projects/spacetraders-api/query";

import { useSession } from "../session/use-session";
import { isNotFound, retryUnlessNotFound } from "../ui/not-found";
import { publicQuery } from "../ui/public-query";
import { HqLink } from "./hq-link";

// One agent: faction, HQ, credits and ships; says so when it is the active agent. A 404 names
// the missing agent (no Retry: the answer won't change); other failures offer Retry.
export function AgentScreen({ agentSymbol }: { agentSymbol: string }): ReactElement {
  const agentQuery = useQuery({
    ...publicQuery(getAgentOptions({ path: { agentSymbol } })),
    retry: retryUnlessNotFound,
  });

  const { agent: active } = useSession();

  const { refetch } = agentQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const agent = agentQuery.data?.data;

  if (agent === undefined) {
    if (agentQuery.isError && isNotFound(agentQuery.error)) {
      return (
        <p role="alert" className="text-sm">
          No agent named {agentSymbol}
        </p>
      );
    }

    if (agentQuery.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load {agentSymbol}.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading {agentSymbol}...</p>;
  }

  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-xl font-semibold">{agent.symbol}</h1>

      {active?.id === agent.symbol ? (
        <p className="text-sm font-medium">This is your active agent</p>
      ) : null}

      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Faction</dt>
        <dd>{agent.startingFaction}</dd>

        <dt className="text-muted-foreground">HQ</dt>
        <dd>
          <HqLink waypointSymbol={agent.headquarters} />
        </dd>

        <dt className="text-muted-foreground">Credits</dt>
        <dd>{agent.credits.toLocaleString("en-US")}</dd>

        <dt className="text-muted-foreground">Ships</dt>
        <dd>{agent.shipCount}</dd>
      </dl>
    </section>
  );
}
