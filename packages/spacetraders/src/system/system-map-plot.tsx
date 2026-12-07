import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { defineChart, dot } from "@tanstack/charts";
import type { ChartPoint } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

import type { MapGroup, MapPoint, MapSeries } from "./map-points";

type SystemMapPlotProps = {
  series: ReadonlyArray<MapSeries>;
  shipMarks: ReadonlyArray<MapPoint>;
  colorOf: (group: MapGroup) => string;
  shipStroke: string;
  title: string;
  description: string;
  onOpen: (waypointSymbol: string) => void;
};

// The map itself, loaded lazily by SystemMap: only this module imports the charts library.
export function SystemMapPlot({
  series,
  shipMarks,
  colorOf,
  shipStroke,
  title,
  description,
  onOpen,
}: SystemMapPlotProps): ReactElement {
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
                fill: colorOf(group),
                stroke: "var(--background)",
                strokeWidth: 2,
              }),
            ),
            dot([...shipMarks], {
              id: "ships",
              x: "x",
              y: "y",
              r: 9,
              fill: "none",
              stroke: shipStroke,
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
    [series, shipMarks, colorOf, shipStroke],
  );

  const open = useCallback(
    (point: ChartPoint<MapPoint> | null) => {
      if (point !== null) {
        onOpen(point.datum.waypointSymbol);
      }
    },
    [onOpen],
  );

  return (
    <Chart
      definition={definition}
      ariaLabel={title}
      ariaDescription={description}
      aspectRatio={1.5}
      initialWidth={480}
      onSelect={open}
    />
  );
}
