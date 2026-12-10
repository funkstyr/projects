import { describe, expect, it } from "vitest";

// The shared vitest presets pin the zone and locale, so a date's rendering doesn't depend on
// the machine (a laptop abroad, CI's UTC) or on another file changing `TZ` mid-run.
// Code under test that needs another zone takes it as input (`formatDeadline`'s `timeZone`).
describe("the test environment", () => {
  it("runs in UTC", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("UTC");
    expect(new Date("2026-12-14T02:00:00.000Z").getDate()).toBe(14);
  });

  it("formats in en-US", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().locale).toBe("en-US");
    expect((1234.5).toLocaleString()).toBe("1,234.5");
  });
});
