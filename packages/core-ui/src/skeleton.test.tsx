import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { Skeleton } from "./skeleton";

afterEach(cleanup);

test("a skeleton pulses and keeps the caller's size and attributes", () => {
  render(<Skeleton className="h-4 w-20" data-testid="loading-name" />);

  const skeleton = screen.getByTestId("loading-name");

  expect(skeleton.dataset["slot"]).toBe("skeleton");
  expect(skeleton.className).toContain("animate-pulse");
  expect(skeleton.className).toContain("w-20");
});
