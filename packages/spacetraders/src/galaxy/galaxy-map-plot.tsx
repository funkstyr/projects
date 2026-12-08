import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { defineChart, dot } from "@tanstack/charts";
import type { ChartPoint } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

import { GALAXY_COLORS } from "./galaxy-points";
import type { GalaxyPoint, GalaxyPoints } from "./galaxy-points";

type GalaxyMapPlotProps = {
  points: GalaxyPoints;
  title: string;
  description: string;
  onOpen: (systemSymbol: string) => void;
};

// The map itself, loaded lazily by GalaxyMap: only this module imports the charts library.
export function GalaxyMapPlot({
  points,
  title,
  description,
  onOpen,
}: GalaxyMapPlotProps): ReactElement {
  const definition = useMemo(
    () =>
      defineChart(
        {
          marks: [
            dot(points.systems, {
              id: "systems",
              x: "x",
              y: "y",
              r: 4,
              fill: GALAXY_COLORS.system,
              stroke: "var(--background)",
              strokeWidth: 2,
            }),
            dot(points.hq, {
              id: "hq",
              x: "x",
              y: "y",
              r: 6,
              fill: GALAXY_COLORS.hq,
              stroke: "var(--background)",
              strokeWidth: 2,
            }),
            dot(points.ships, {
              id: "ships",
              x: "x",
              y: "y",
              r: 10,
              fill: "none",
              stroke: GALAXY_COLORS.ships,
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
            format: (point: ChartPoint<GalaxyPoint>) => point.datum.label,
          },
        },
      ),
    [points],
  );

  const open = useCallback(
    (point: ChartPoint<GalaxyPoint> | null) => {
      if (point !== null) {
        onOpen(point.datum.systemSymbol);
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
