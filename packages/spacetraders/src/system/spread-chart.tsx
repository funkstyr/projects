import { Suspense, lazy, useMemo } from "react";
import type { ReactElement } from "react";

import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import { ChartFrame } from "../ui/chart-frame";
import { PlotFallback } from "../ui/plot-fallback";
import { SERIES_COLORS } from "../ui/series-colors";
import type { Spread } from "./spread-plot";

const SpreadPlot = lazy(() =>
  import("./spread-plot").then((module) => ({ default: module.SpreadPlot })),
);

const BAR_COLOR = SERIES_COLORS[0] ?? "";
const TITLE = "Price spread per good";

// Same size as the chart, so nothing jumps when the charts chunk arrives.
const PLOT_FALLBACK = <PlotFallback aspectRatio={3} />;

// sellPrice - purchasePrice: what a unit bought here and sold straight back would make (or lose).
function spreads(goods: ReadonlyArray<MarketTradeGood>): Array<Spread> {
  return goods.map((good) => ({
    symbol: good.symbol,
    spread: good.sellPrice - good.purchasePrice,
  }));
}

// One bar per good; the goods table above is its table view.
export function SpreadChart({ goods }: { goods: ReadonlyArray<MarketTradeGood> }): ReactElement {
  const rows = useMemo(() => spreads(goods), [goods]);

  const description = `Sell price minus purchase price for ${rows.length} goods`;

  return (
    <ChartFrame title={TITLE} description={description}>
      <Suspense fallback={PLOT_FALLBACK}>
        <SpreadPlot rows={rows} color={BAR_COLOR} title={TITLE} description={description} />
      </Suspense>
    </ChartFrame>
  );
}
