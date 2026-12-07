import { useMemo } from "react";
import type { ReactElement } from "react";
import { defineChart, lineY } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleUtc } from "@tanstack/charts/scales/time";

export type CreditPoint = { at: Date; credits: number };

type CreditsPlotProps = {
  points: ReadonlyArray<CreditPoint>;
  color: string;
  title: string;
  description: string;
};

// The chart itself, loaded lazily by CreditsChart: only this module imports the charts library.
export function CreditsPlot({ points, color, title, description }: CreditsPlotProps): ReactElement {
  const definition = useMemo(
    () =>
      defineChart({
        marks: [lineY([...points], { x: "at", y: "credits", points: true, stroke: color })],
        scales: {
          x: { scale: scaleUtc },
          y: { scale: scaleLinear, nice: true, grid: true, axis: { label: "Credits" } },
        },
      }),
    [points, color],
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
