import { useMemo } from "react";
import type { ReactElement } from "react";
import { defineChart, lineY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";

import type { CreditSample } from "../session/session-store";
import { ChartFrame } from "../ui/chart-frame";
import { SERIES_COLORS } from "../ui/series-colors";

const SERIES_COLOR = SERIES_COLORS[0] ?? "";
const SWATCH_STYLE = { background: SERIES_COLOR };
const TITLE = "Credits over time";

type Point = { at: Date; credits: number };

// Sample ids are `<agentSymbol>|<ISO time>`.
function toPoints(samples: ReadonlyArray<CreditSample>): Array<Point> {
  return samples
    .map((sample) => ({
      at: new Date(sample.id.slice(sample.agentSymbol.length + 1)),
      credits: sample.credits,
    }))
    .toSorted((a, b) => a.at.getTime() - b.at.getTime());
}

export function CreditsChart({ samples }: { samples: ReadonlyArray<CreditSample> }): ReactElement {
  const points = useMemo(() => toPoints(samples), [samples]);

  const definition = useMemo(
    () =>
      defineChart({
        marks: [lineY(points, { x: "at", y: "credits", points: true, stroke: SERIES_COLOR })],
        scales: {
          x: { scale: scaleUtc },
          y: { scale: scaleLinear, nice: true, grid: true, axis: { label: "Credits" } },
        },
      }),
    [points],
  );

  const first = points[0];
  const last = points.at(-1);
  const description = `${points.length} samples of your credits`;

  return (
    <ChartFrame title={TITLE} description={description}>
      <Chart
        definition={definition}
        ariaLabel={TITLE}
        ariaDescription={description}
        aspectRatio={3}
        initialWidth={480}
      />

      <p className="text-muted-foreground flex items-center gap-2 text-xs">
        <span aria-hidden="true" className="inline-block h-0.5 w-4" style={SWATCH_STYLE} />
        Credits: {first?.credits.toLocaleString("en-US")} to {last?.credits.toLocaleString("en-US")}
      </p>
    </ChartFrame>
  );
}
