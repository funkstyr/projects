import { expect, it } from "vitest";

import { formatDuration } from "./format-duration";

it("seconds, minutes and seconds, hours and minutes", () => {
  expect(formatDuration(46)).toBe("46s");
  expect(formatDuration(100)).toBe("1m 40s");
  expect(formatDuration(120)).toBe("2m");
  expect(formatDuration(3700)).toBe("1h 1m");
});
