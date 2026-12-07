import { lazy } from "react";
import type { ReactElement } from "react";
import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { PlotSlot } from "./plot-slot";

function Plot(): ReactElement {
  return <svg aria-label="Plot" />;
}

const LoadedPlot = lazy(() => Promise.resolve({ default: Plot }));

const MissingPlot = lazy(() =>
  Promise.reject(new Error("Failed to fetch dynamically imported module")),
);

test("holds the chart's place while it loads, then shows it", async () => {
  render(
    <PlotSlot aspectRatio={3}>
      <LoadedPlot />
    </PlotSlot>,
  );

  expect(await screen.findByLabelText("Plot")).toBeTruthy();
});

test("a chart chunk that fails to load says so in the chart's box, not taking the screen down", async () => {
  // React reports the caught error to the console.
  const report = vi.spyOn(console, "error").mockImplementation(() => undefined);

  render(
    <div>
      <p>Legend</p>

      <PlotSlot aspectRatio={1.5}>
        <MissingPlot />
      </PlotSlot>
    </div>,
  );

  const unavailable = await screen.findByText("Chart unavailable");

  expect(unavailable.closest("[style]")?.getAttribute("style")).toContain("aspect-ratio: 1.5");
  expect(screen.getByText("Legend")).toBeTruthy();

  report.mockRestore();
});
