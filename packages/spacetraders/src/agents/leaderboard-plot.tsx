import { useMemo } from "react";
import type { ReactElement } from "react";
import { barY, defineChart } from "@tanstack/charts";
import type { ChartPoint } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

import { leaderboardLabel } from "./leaderboard-label";
import type { LeaderboardEntry } from "./leaderboard-label";

function formatEntry(point: ChartPoint<LeaderboardEntry>): string {
  return leaderboardLabel(point.datum);
}

type LeaderboardPlotProps = {
  entries: ReadonlyArray<LeaderboardEntry>;
  color: string;
  title: string;
  description: string;
};

// The chart itself, loaded lazily by LeaderboardChart: only this module imports the charts library.
export function LeaderboardPlot({
  entries,
  color,
  title,
  description,
}: LeaderboardPlotProps): ReactElement {
  const definition = useMemo(
    () =>
      defineChart(
        {
          marks: [barY([...entries], { x: "agentSymbol", y: "credits", fill: color })],
          scales: {
            x: { scale: scaleBand<string> },
            y: { scale: scaleLinear, nice: true, grid: true, axis: { label: "Credits" } },
          },
        },
        { tooltip: { use: tooltip, format: formatEntry } },
      ),
    [entries, color],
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
