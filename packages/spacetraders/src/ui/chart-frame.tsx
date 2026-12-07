import type { ReactElement, ReactNode } from "react";
import { Chart } from "@tanstack/charts/react";
import type { ChartDefinition } from "@tanstack/charts/react";

import { cn } from "@projects/core-ui/utils";

// Categorical colours, in fixed order, from the CSS variables in styles.css.
export const SERIES_COLORS: ReadonlyArray<string> = [
  "var(--st-series-1)",
  "var(--st-series-2)",
  "var(--st-series-3)",
  "var(--st-series-4)",
  "var(--st-series-5)",
  "var(--st-series-6)",
  "var(--st-series-7)",
  "var(--st-series-8)",
];

type ChartFrameProps<T> = {
  title: string;
  description: string;
  definition: ChartDefinition<T>;
  aspectRatio?: number;
  className?: string;
  // A table view of the same data, for readers who cannot use the plot.
  children?: ReactNode;
};

export function ChartFrame<T>({
  title,
  description,
  definition,
  aspectRatio = 16 / 9,
  className,
  children,
}: ChartFrameProps<T>): ReactElement {
  return (
    <figure aria-label={title} className={cn("flex flex-col gap-2", className)}>
      <figcaption className="flex flex-col">
        <span className="text-sm font-medium">{title}</span>

        <span className="text-muted-foreground text-xs">{description}</span>
      </figcaption>

      <Chart
        definition={definition}
        ariaLabel={title}
        ariaDescription={description}
        aspectRatio={aspectRatio}
        initialWidth={480}
      />

      {children}
    </figure>
  );
}
