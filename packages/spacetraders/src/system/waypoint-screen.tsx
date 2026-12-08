import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { getWaypointOptions } from "@projects/spacetraders-api/query";

import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";
import { STATIC_STALE_MS, publicQuery } from "../ui/public-query";
import { ChartedBy } from "./charted-by";
import { ConstructionPanel } from "./construction-panel";
import { JumpGatePanel } from "./jump-gate-panel";
import { MarketPanel } from "./market-panel";
import { ShipyardPanel } from "./shipyard-panel";

type WaypointScreenProps = { systemSymbol: string; waypointSymbol: string };

// A waypoint's type, place and traits; its market and shipyard when it has them; a jump gate's
// connections; the materials of one under construction.
export function WaypointScreen({
  systemSymbol,
  waypointSymbol,
}: WaypointScreenProps): ReactElement {
  const waypointQuery = useQuery({
    ...publicQuery(getWaypointOptions({ path: { systemSymbol, waypointSymbol } })),
    staleTime: STATIC_STALE_MS,
  });

  const systemPath = useMemo((): StPath => ({ to: "system", systemSymbol }), [systemSymbol]);

  const { refetch } = waypointQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const waypoint = waypointQuery.data?.data;

  if (waypoint === undefined) {
    if (waypointQuery.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load {waypointSymbol}.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading {waypointSymbol}...</p>;
  }

  const has = (trait: string): boolean => waypoint.traits.some((t) => t.symbol === trait);

  return (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{waypoint.symbol}</h1>

        <p className="text-muted-foreground text-xs">
          {waypoint.type} at ({waypoint.x}, {waypoint.y}) in{" "}
          <StLink path={systemPath}>{systemSymbol}</StLink>
        </p>
      </header>

      <section aria-label="Traits" className="flex flex-col gap-1">
        <h2 className="text-sm font-medium">Traits</h2>

        <ul className="flex flex-col gap-1 text-xs">
          {waypoint.traits.map((trait) => (
            <li key={trait.symbol}>
              <span className="font-medium">{trait.name}</span>: {trait.description}
            </li>
          ))}
        </ul>
      </section>

      {waypoint.chart?.submittedBy === undefined ? null : (
        <ChartedBy charter={waypoint.chart.submittedBy} submittedOn={waypoint.chart.submittedOn} />
      )}

      {waypoint.type === "JUMP_GATE" ? (
        <JumpGatePanel systemSymbol={systemSymbol} waypointSymbol={waypointSymbol} />
      ) : null}

      {waypoint.isUnderConstruction ? (
        <ConstructionPanel systemSymbol={systemSymbol} waypointSymbol={waypointSymbol} />
      ) : null}

      {has("MARKETPLACE") ? (
        <MarketPanel systemSymbol={systemSymbol} waypointSymbol={waypointSymbol} />
      ) : null}

      {has("SHIPYARD") ? (
        <ShipyardPanel systemSymbol={systemSymbol} waypointSymbol={waypointSymbol} />
      ) : null}
    </section>
  );
}
