import { useCallback, useMemo } from "react";
import type { CSSProperties, ReactElement } from "react";
import { defineChart, dot } from "@tanstack/charts";
import type { ChartPoint } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

import type { Ship, Waypoint } from "@projects/spacetraders-api/query";

import { useStNavigate } from "../nav/link-context";
import { ChartFrame } from "../ui/chart-frame";
import { SERIES_COLORS } from "../ui/series-colors";
import { MAP_GROUPS, shipPoints, waypointSeries } from "./map-points";
import type { MapGroup, MapPoint } from "./map-points";

const SHIP_STROKE = "var(--foreground)";
const SHIP_SWATCH: CSSProperties = { borderColor: SHIP_STROKE };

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

  const definition = useMemo(
    () =>
      defineChart(
        {
          marks: [
            ...series.map(({ group, points }) =>
              dot(points, {
                id: group,
                x: "x",
                y: "y",
                r: 4,
                fill: groupColor(group),
                stroke: "var(--background)",
                strokeWidth: 2,
              }),
            ),
            dot(shipMarks, {
              id: "ships",
              x: "x",
              y: "y",
              r: 9,
              fill: "none",
              stroke: SHIP_STROKE,
              strokeWidth: 2,
            }),
          ],
          scales: {
            x: { scale: scaleLinear, nice: true, axis: { label: "x" } },
            y: { scale: scaleLinear, nice: true, grid: true, axis: { label: "y" } },
          },
        },
        {
          tooltip: {
            use: tooltip,
            sticky: false,
            format: (point: ChartPoint<MapPoint>) => point.datum.label,
          },
        },
      ),
    [series, shipMarks],
  );

  const navigate = useStNavigate();

  const open = useCallback(
    (point: ChartPoint<MapPoint> | null) => {
      if (point !== null) {
        navigate({ to: "waypoint", systemSymbol, waypointSymbol: point.datum.waypointSymbol });
      }
    },
    [navigate, systemSymbol],
  );

  const title = `${systemSymbol} map`;
  const description = `${waypoints.length} waypoints by type; rings mark waypoints where your ships are parked`;

  return (
    <ChartFrame title={title} description={description}>
      <Chart
        definition={definition}
        ariaLabel={title}
        ariaDescription={description}
        aspectRatio={1.5}
        initialWidth={480}
        onSelect={open}
      />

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
