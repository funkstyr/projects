import { describe, expect, it } from "vitest";

import { formatDeadline } from "./format-deadline";

// 02:00 UTC on the 14th is still the 13th in New York and already midday the 14th in Tokyo.
const DEADLINE = "2026-12-14T02:00:00.000Z";

describe("formatDeadline", () => {
  it("gives the local date, not the UTC one", () => {
    expect(formatDeadline(DEADLINE, { timeZone: "America/New_York" })).toBe("Dec 13, 2026");
    expect(formatDeadline(DEADLINE, { timeZone: "Asia/Tokyo" })).toBe("Dec 14, 2026");
  });

  it("adds the local time when asked", () => {
    expect(formatDeadline(DEADLINE, { timeZone: "America/New_York", withTime: true })).toBe(
      "Dec 13, 2026, 9:00 PM",
    );
  });
});
