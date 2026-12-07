import { barY, defineChart } from "@tanstack/charts";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { scaleOrdinal } from "@tanstack/charts/scales/ordinal";
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { fixtureFetch, loadFixture } from "../test/fixture-fetch";
import { renderSt } from "../test/render-st";
import { ChartFrame } from "./chart-frame";
import { SERIES_COLORS } from "./series-colors";

const DATA = [
  { id: "a", label: "A", value: 3 },
  { id: "b", label: "B", value: 5 },
];

const DEFINITION = defineChart({
  marks: [barY(DATA, { x: "label", y: "value", fill: "label" })],
  scales: { x: { scale: scaleBand<string> }, y: { scale: scaleLinear } },
  color: { scale: () => scaleOrdinal<string, string>().range([...SERIES_COLORS]) },
});

const noFetch = fixtureFetch(loadFixture("status"));

test("ChartFrame exposes its title as the accessible name", () => {
  renderSt(
    <ChartFrame title="Credits by ship" description="Two ships">
      <Chart
        definition={DEFINITION}
        ariaLabel="Credits by ship"
        ariaDescription="Two ships"
        aspectRatio={2}
        initialWidth={480}
      />
    </ChartFrame>,
    noFetch,
  );

  const figure = screen.getByRole("figure", { name: "Credits by ship" });

  expect(figure.textContent).toContain("Credits by ship");
  expect(screen.getByLabelText("Credits by ship", { selector: "svg, [role]" })).toBeTruthy();
});
