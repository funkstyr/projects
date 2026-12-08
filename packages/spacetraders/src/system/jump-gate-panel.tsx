import { useMemo } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { getJumpGateOptions } from "@projects/spacetraders-api/query";

import { useKnowSystems } from "../galaxy/use-know-systems";
import { StLink } from "../nav/link-context";
import { systemOfWaypoint } from "../nav/system-of-waypoint";
import { STATIC_STALE_MS, publicQuery } from "../ui/public-query";

type JumpGatePanelProps = { systemSymbol: string; waypointSymbol: string };

const NO_CONNECTIONS: ReadonlyArray<string> = [];

// The systems a jump gate connects to, each a link to its system and recorded as known (gate).
export function JumpGatePanel({ systemSymbol, waypointSymbol }: JumpGatePanelProps): ReactElement {
  const gateQuery = useQuery({
    ...publicQuery(getJumpGateOptions({ path: { systemSymbol, waypointSymbol } })),
    staleTime: STATIC_STALE_MS,
  });

  const connections = gateQuery.data?.data.connections ?? NO_CONNECTIONS;

  const systems = useMemo(() => connections.map(systemOfWaypoint), [connections]);

  useKnowSystems(systems, "gate");

  return (
    <section aria-labelledby="jump-gate-heading" className="flex flex-col gap-1">
      <h2 id="jump-gate-heading" className="text-sm font-medium">
        Jump gate
      </h2>

      {gateQuery.isError ? (
        <p role="alert" className="text-sm">
          Connections unavailable
        </p>
      ) : gateQuery.data === undefined ? (
        <p className="text-muted-foreground text-xs">Loading connections...</p>
      ) : connections.length === 0 ? (
        <p className="text-muted-foreground text-xs">No connections</p>
      ) : (
        <ul aria-label="Connections" className="flex flex-col gap-1 text-sm">
          {connections.map((gate) => (
            <Connection key={gate} gate={gate} />
          ))}
        </ul>
      )}
    </section>
  );
}

function Connection({ gate }: { gate: string }): ReactElement {
  const systemSymbol = systemOfWaypoint(gate);

  const path = useMemo(() => ({ to: "system", systemSymbol }) as const, [systemSymbol]);

  return (
    <li>
      <StLink path={path}>{systemSymbol}</StLink>
      <span className="text-muted-foreground text-xs"> through {gate}</span>
    </li>
  );
}
