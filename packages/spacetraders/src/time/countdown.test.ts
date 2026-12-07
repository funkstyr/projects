import { describe, expect, it } from "vitest";

import { formatRemaining, remainingMs } from "./countdown";

describe("formatRemaining", () => {
  it("formats zero", () => {
    expect(formatRemaining(0)).toBe("0s");
  });

  it("formats seconds", () => {
    expect(formatRemaining(45_000)).toBe("45s");
  });

  it("formats minutes with padded seconds", () => {
    expect(formatRemaining(185_000)).toBe("3m 05s");
  });

  it("formats hours with padded minutes", () => {
    expect(formatRemaining(3_720_000)).toBe("1h 02m");
  });
});

describe("remainingMs", () => {
  it("clamps the past to 0", () => {
    const now = Date.parse("2026-01-01T00:00:10Z");
    expect(remainingMs("2026-01-01T00:00:00Z", now)).toBe(0);
  });

  it("returns the time left", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    expect(remainingMs("2026-01-01T00:00:30Z", now)).toBe(30_000);
  });
});
