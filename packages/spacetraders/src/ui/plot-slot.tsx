import { Component, Suspense, useMemo } from "react";
import type { CSSProperties, ReactElement, ReactNode } from "react";

type BoundaryProps = { style: CSSProperties; children: ReactNode };

type BoundaryState = { failed: boolean };

// Catches a chart that fails to render, or whose chunk fails to load, and says so in the chart's
// box, so the rest of the screen stays (React has no hook for this).
class PlotBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  override render(): ReactNode {
    if (!this.state.failed) {
      return this.props.children;
    }

    return (
      <div
        className="text-muted-foreground flex w-full items-center justify-center border border-dashed text-xs"
        style={this.props.style}
      >
        Chart unavailable
      </div>
    );
  }
}

type PlotSlotProps = { aspectRatio: number; children: ReactNode };

// Where a lazily loaded chart goes: a box of the chart's aspect ratio while the charts chunk
// loads (nothing jumps when it arrives), and "Chart unavailable" in that box if it fails.
export function PlotSlot({ aspectRatio, children }: PlotSlotProps): ReactElement {
  const style = useMemo(() => ({ aspectRatio }), [aspectRatio]);

  const loading = useMemo(
    () => <div aria-hidden="true" data-plot-fallback="" className="w-full" style={style} />,
    [style],
  );

  return (
    <PlotBoundary style={style}>
      <Suspense fallback={loading}>{children}</Suspense>
    </PlotBoundary>
  );
}
