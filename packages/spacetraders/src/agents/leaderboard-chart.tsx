import { Suspense, lazy } from "react";
import type { ReactElement } from "react";

import { useServerStatus } from "../session/use-server-status";
import { ChartFrame } from "../ui/chart-frame";
import { PlotFallback } from "../ui/plot-fallback";
import { SERIES_COLORS } from "../ui/series-colors";
import { leaderboardLabel } from "./leaderboard-label";

const LeaderboardPlot = lazy(() =>
  import("./leaderboard-plot").then((module) => ({ default: module.LeaderboardPlot })),
);

const BAR_COLOR = SERIES_COLORS[0] ?? "";
const TITLE = "Most credits";

// Same size as the chart, so nothing jumps when the charts chunk arrives.
const PLOT_FALLBACK = <PlotFallback aspectRatio={3} />;

// The server's top agents by credits (from the status response); every bar is also listed as text.
export function LeaderboardChart(): ReactElement | null {
  const { leaderboards } = useServerStatus();

  const entries = leaderboards?.mostCredits;

  if (entries === undefined) {
    return null;
  }

  const description = `The ${entries.length} agents with the most credits`;

  return (
    <ChartFrame title={TITLE} description={description}>
      <Suspense fallback={PLOT_FALLBACK}>
        <LeaderboardPlot
          entries={entries}
          color={BAR_COLOR}
          title={TITLE}
          description={description}
        />
      </Suspense>

      <ol className="text-muted-foreground grid grid-cols-2 gap-x-4 text-xs">
        {entries.map((entry) => (
          <li key={entry.agentSymbol}>{leaderboardLabel(entry)}</li>
        ))}
      </ol>
    </ChartFrame>
  );
}
