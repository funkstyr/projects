import { Suspense, lazy, useCallback, useMemo } from "react";
import type { CSSProperties, ReactElement } from "react";

import type { Ship, Waypoint } from "@projects/spacetraders-api/query";

import { useStNavigate } from "../nav/link-context";
import { ChartFrame } from "../ui/chart-frame";
import { PlotFallback } from "../ui/plot-fallback";
import { SERIES_COLORS } from "../ui/series-colors";
import { MAP_GROUPS, shipPoints, waypointSeries } from "./map-points";
import type { MapGroup } from "./map-points";

const SystemMapPlot = lazy(() =>
  import("./system-map-plot").then((module) => ({ default: module.SystemMapPlot })),
);

const SHIP_STROKE = "var(--foreground)";
const SHIP_SWATCH: CSSProperties = { borderColor: SHIP_STROKE };

// Same size as the chart, so nothing jumps when the charts chunk arrives.
const PLOT_FALLBACK = <PlotFallback aspectRatio={1.5} />;

function groupColor(group: MapGroup): string {
  return SERIES_COLORS[MAP_GROUPS.indexOf(group)] ?? "";
}

type SystemMapProps = {
  systemSymbol: string;
  waypoints: ReadonlyArray<Waypoint>;
  ships: ReadonlyArray<Ship>;
};

// Waypoints at their x/y, coloured by type group; your parked ships as rings over their
// waypoint. A click (or Enter on the focused mark) opens the waypoint.
export function SystemMap({ systemSymbol, waypoints, ships }: SystemMapProps): ReactElement {
  const series = useMemo(() => waypointSeries(waypoints), [waypoints]);

  const shipMarks = useMemo(() => shipPoints(ships, waypoints), [ships, waypoints]);

  const navigate = useStNavigate();

  const open = useCallback(
    (waypointSymbol: string) => navigate({ to: "waypoint", systemSymbol, waypointSymbol }),
    [navigate, systemSymbol],
  );

  const title = `${systemSymbol} map`;
  const description = `${waypoints.length} waypoints by type; rings mark waypoints where your ships are parked`;

  return (
    <ChartFrame title={title} description={description}>
      <Suspense fallback={PLOT_FALLBACK}>
        <SystemMapPlot
          series={series}
          shipMarks={shipMarks}
          colorOf={groupColor}
          shipStroke={SHIP_STROKE}
          title={title}
          description={description}
          onOpen={open}
        />
      </Suspense>

      <ul
        aria-label="Legend"
        className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs"
      >
        {series.map(({ group, points }) => (
          <LegendItem key={group} color={groupColor(group)} label={`${group} (${points.length})`} />
        ))}

        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block size-3 rounded-full border-2"
            style={SHIP_SWATCH}
          />
          Your ships ({shipMarks.length} waypoints)
        </li>
      </ul>
    </ChartFrame>
  );
}

function LegendItem({ color, label }: { color: string; label: string }): ReactElement {
  const style = useMemo(() => ({ background: color }), [color]);

  return (
    <li className="flex items-center gap-1.5">
      <span aria-hidden="true" className="inline-block size-2.5 rounded-full" style={style} />
      {label}
    </li>
  );
}
