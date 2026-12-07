import { useMemo } from "react";
import type { ReactElement } from "react";

// Holds a lazily loaded chart's place at the chart's own aspect ratio, so nothing jumps when the
// charts library arrives.
export function PlotFallback({ aspectRatio }: { aspectRatio: number }): ReactElement {
  const style = useMemo(() => ({ aspectRatio }), [aspectRatio]);

  return <div aria-hidden="true" data-plot-fallback="" className="w-full" style={style} />;
}
