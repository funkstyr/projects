import type { ReactElement, ReactNode } from "react";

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

type ChartFrameProps = {
  title: string;
  description: string;
  className?: string;
  // The chart itself (<Chart> or <CanvasChart>, given the same title/description as ariaLabel/ariaDescription).
  children: ReactNode;
};

export function ChartFrame({
  title,
  description,
  className,
  children,
}: ChartFrameProps): ReactElement {
  return (
    <figure aria-label={title} className={cn("flex flex-col gap-2", className)}>
      <figcaption className="flex flex-col">
        <span className="text-sm font-medium">{title}</span>

        <span className="text-muted-foreground text-xs">{description}</span>
      </figcaption>

      {children}
    </figure>
  );
}
