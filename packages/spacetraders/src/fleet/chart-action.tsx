import { useCallback, useState } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { createChartMutation, getWaypointOptions } from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { publicQuery, STATIC_STALE_MS } from "../ui/public-query";
import { ActionButton } from "./action-button";
import { chartBlock } from "./chart-block";
import { useShipMutation } from "./use-ship-mutation";

// Chart the waypoint the ship is at, once the API marks it uncharted: the response's waypoint
// replaces the cached ones (useShipMutation), and the result is announced.
export function ChartAction({ ship }: { ship: Ship }): ReactElement {
  const { symbol: shipSymbol } = ship;

  const { systemSymbol, waypointSymbol } = ship.nav;

  const { data, isError } = useQuery({
    ...publicQuery(getWaypointOptions({ path: { systemSymbol, waypointSymbol } })),
    staleTime: STATIC_STALE_MS,
  });

  const [charted, setCharted] = useState<string | undefined>(undefined);

  const chart = useShipMutation(shipSymbol, createChartMutation());

  const { mutate } = chart;

  const run = useCallback(() => {
    mutate(
      { path: { shipSymbol } },
      {
        onSuccess: (response) => {
          setCharted(response.data.waypoint.symbol);
        },
      },
    );
  }, [mutate, shipSymbol]);

  const block = chartBlock(ship, data?.data, isError);

  return (
    <div className="flex flex-col gap-1">
      <ActionButton
        disabled={block !== undefined}
        pending={chart.isPending}
        errorMessage={chart.errorMessage}
        reason={block}
        onClick={run}
      >
        Chart
      </ActionButton>

      <output className="text-muted-foreground text-xs">
        {charted === undefined ? "" : `Charted ${charted}`}
      </output>
    </div>
  );
}
