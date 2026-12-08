import { expect, it } from "vitest";

import { formatAge } from "./format-age";

const SEEN = "2026-12-07T10:00:00.000Z";

const after = (ms: number) => Date.parse(SEEN) + ms;

it.each([
  [0, "just now"],
  [59_000, "just now"],
  [60_000, "1 minute ago"],
  [12 * 60_000 + 30_000, "12 minutes ago"],
  [60 * 60_000, "1 hour ago"],
  [23 * 60 * 60_000, "23 hours ago"],
  [3 * 24 * 60 * 60_000, "3 days ago"],
])("%i ms later reads %s", (ms, label) => {
  expect(formatAge(SEEN, after(ms))).toBe(label);
});

it("a time in the future reads as just now", () => {
  expect(formatAge(SEEN, after(-5000))).toBe("just now");
});
