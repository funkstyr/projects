import { Suspense, lazy, useMemo } from "react";
import type { ReactElement } from "react";

import type { CreditSample } from "../session/session-store";
import { ChartFrame } from "../ui/chart-frame";
import { PlotFallback } from "../ui/plot-fallback";
import { SERIES_COLORS } from "../ui/series-colors";
import type { CreditPoint } from "./credits-plot";

const CreditsPlot = lazy(() =>
  import("./credits-plot").then((module) => ({ default: module.CreditsPlot })),
);

const SERIES_COLOR = SERIES_COLORS[0] ?? "";
const SWATCH_STYLE = { background: SERIES_COLOR };
const TITLE = "Credits over time";

// Same size as the chart, so nothing jumps when the charts chunk arrives.
const PLOT_FALLBACK = <PlotFallback aspectRatio={3} />;

// Sample ids are `<agentSymbol>|<ISO time>`.
function toPoints(samples: ReadonlyArray<CreditSample>): Array<CreditPoint> {
  return samples
    .map((sample) => ({
      at: new Date(sample.id.slice(sample.agentSymbol.length + 1)),
      credits: sample.credits,
    }))
    .toSorted((a, b) => a.at.getTime() - b.at.getTime());
}

export function CreditsChart({ samples }: { samples: ReadonlyArray<CreditSample> }): ReactElement {
  const points = useMemo(() => toPoints(samples), [samples]);

  const first = points[0];
  const last = points.at(-1);
  const description = `${points.length} samples of your credits`;

  return (
    <ChartFrame title={TITLE} description={description}>
      <Suspense fallback={PLOT_FALLBACK}>
        <CreditsPlot points={points} color={SERIES_COLOR} title={TITLE} description={description} />
      </Suspense>

      <p className="text-muted-foreground flex items-center gap-2 text-xs">
        <span aria-hidden="true" className="inline-block h-0.5 w-4" style={SWATCH_STYLE} />
        Credits: {first?.credits.toLocaleString("en-US")} to {last?.credits.toLocaleString("en-US")}
      </p>
    </ChartFrame>
  );
}
