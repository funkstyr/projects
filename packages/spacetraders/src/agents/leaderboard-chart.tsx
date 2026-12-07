import { useMemo } from "react";
import type { ReactElement } from "react";
import { barY, defineChart } from "@tanstack/charts";
import type { ChartPoint } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

import { useServerStatus } from "../session/use-server-status";
import { ChartFrame } from "../ui/chart-frame";
import { SERIES_COLORS } from "../ui/series-colors";

const BAR_COLOR = SERIES_COLORS[0] ?? "";
const TITLE = "Most credits";

type Entry = { agentSymbol: string; credits: number };

function label(entry: Entry): string {
  return `${entry.agentSymbol}: ${entry.credits.toLocaleString("en-US")}`;
}

function formatEntry(point: ChartPoint<Entry>): string {
  return label(point.datum);
}

// The server's top agents by credits (from the status response); every bar is also listed as text.
export function LeaderboardChart(): ReactElement | null {
  const { leaderboards } = useServerStatus();

  const entries = leaderboards?.mostCredits;

  const definition = useMemo(
    () =>
      defineChart(
        {
          marks: [barY(entries ?? [], { x: "agentSymbol", y: "credits", fill: BAR_COLOR })],
          scales: {
            x: { scale: scaleBand<string> },
            y: { scale: scaleLinear, nice: true, grid: true, axis: { label: "Credits" } },
          },
        },
        { tooltip: { use: tooltip, format: formatEntry } },
      ),
    [entries],
  );

  if (entries === undefined) {
    return null;
  }

  const description = `The ${entries.length} agents with the most credits`;

  return (
    <ChartFrame title={TITLE} description={description}>
      <Chart
        definition={definition}
        ariaLabel={TITLE}
        ariaDescription={description}
        aspectRatio={3}
        initialWidth={480}
      />

      <ol className="text-muted-foreground grid grid-cols-2 gap-x-4 text-xs">
        {entries.map((entry) => (
          <li key={entry.agentSymbol}>{label(entry)}</li>
        ))}
      </ol>
    </ChartFrame>
  );
}
