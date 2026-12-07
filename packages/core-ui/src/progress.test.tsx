import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from "./progress";

afterEach(cleanup);

test("a progressbar is named by its label and reports its value", () => {
  render(
    <Progress value={60}>
      <ProgressLabel>Loading table</ProgressLabel>

      <ProgressValue />

      <ProgressTrack>
        <ProgressIndicator />
      </ProgressTrack>
    </Progress>,
  );

  const bar = screen.getByRole("progressbar", { name: "Loading table" });

  expect(bar.getAttribute("aria-valuenow")).toBe("60");
  expect(screen.getByText("60%")).toBeTruthy();
});
