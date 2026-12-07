import { useMemo } from "react";
import type { ReactElement } from "react";
import { barY, defineChart } from "@tanstack/charts";
import type { ChartPoint } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

import type { MarketTradeGood } from "@projects/spacetraders-api/query";

import { ChartFrame } from "../ui/chart-frame";
import { SERIES_COLORS } from "../ui/series-colors";

const BAR_COLOR = SERIES_COLORS[0] ?? "";
const TITLE = "Price spread per good";

type Spread = { symbol: string; spread: number };

// sellPrice - purchasePrice: what a unit bought here and sold straight back would make (or lose).
function spreads(goods: ReadonlyArray<MarketTradeGood>): Array<Spread> {
  return goods.map((good) => ({
    symbol: good.symbol,
    spread: good.sellPrice - good.purchasePrice,
  }));
}

function formatSpread(point: ChartPoint<Spread>): string {
  return `${point.datum.symbol}: ${point.datum.spread.toLocaleString("en-US")} credits`;
}

// One bar per good; the goods table above is its table view.
export function SpreadChart({ goods }: { goods: ReadonlyArray<MarketTradeGood> }): ReactElement {
  const rows = useMemo(() => spreads(goods), [goods]);

  const definition = useMemo(
    () =>
      defineChart(
        {
          marks: [barY(rows, { x: "symbol", y: "spread", fill: BAR_COLOR })],
          scales: {
            x: { scale: scaleBand<string> },
            y: { scale: scaleLinear, nice: true, grid: true, axis: { label: "Credits" } },
          },
        },
        { tooltip: { use: tooltip, format: formatSpread } },
      ),
    [rows],
  );

  const description = `Sell price minus purchase price for ${rows.length} goods`;

  return (
    <ChartFrame title={TITLE} description={description}>
      <Chart
        definition={definition}
        ariaLabel={TITLE}
        ariaDescription={description}
        aspectRatio={3}
        initialWidth={480}
      />
    </ChartFrame>
  );
}
