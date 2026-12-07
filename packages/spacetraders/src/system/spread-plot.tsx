import { useMemo } from "react";
import type { ReactElement } from "react";
import { barY, defineChart } from "@tanstack/charts";
import type { ChartPoint } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

export type Spread = { symbol: string; spread: number };

function formatSpread(point: ChartPoint<Spread>): string {
  return `${point.datum.symbol}: ${point.datum.spread.toLocaleString("en-US")} credits`;
}

type SpreadPlotProps = {
  rows: ReadonlyArray<Spread>;
  color: string;
  title: string;
  description: string;
};

// The chart itself, loaded lazily by SpreadChart: only this module imports the charts library.
export function SpreadPlot({ rows, color, title, description }: SpreadPlotProps): ReactElement {
  const definition = useMemo(
    () =>
      defineChart(
        {
          marks: [barY([...rows], { x: "symbol", y: "spread", fill: color })],
          scales: {
            x: { scale: scaleBand<string> },
            y: { scale: scaleLinear, nice: true, grid: true, axis: { label: "Credits" } },
          },
        },
        { tooltip: { use: tooltip, format: formatSpread } },
      ),
    [rows, color],
  );

  return (
    <Chart
      definition={definition}
      ariaLabel={title}
      ariaDescription={description}
      aspectRatio={3}
      initialWidth={480}
    />
  );
}
