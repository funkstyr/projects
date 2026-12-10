import { afterEach, describe, expect, it, vi } from "vitest";

import {
  InvariantError,
  reportInvariantsTo,
  throwOnInvariants,
} from "@projects/room-protocol/invariant";

import { metaNumber } from "./room-store";

afterEach(() => {
  throwOnInvariants();
  vi.restoreAllMocks();
});

// Numbers in the `meta` table are stored as text (`listing_seats`, `refresh_at`, ...).
describe("metaNumber", () => {
  it("reads an integer back, and an absent key as null", () => {
    expect(metaNumber("listing_seats", "3")).toBe(3);
    expect(metaNumber("refresh_at", "1765400000000")).toBe(1_765_400_000_000);
    expect(metaNumber("refresh_at", undefined)).toBeNull();
  });

  // `Number()` made these NaN, which reached `setAlarm`.
  it.each(["soon", "", "3.5", "NaN", "1e3x"])("throws on a corrupt value %p", (value) => {
    expect(() => metaNumber("refresh_at", value)).toThrow(InvariantError);
  });

  it("in production, reports the corrupt value and reads it as absent", () => {
    const failures: Array<unknown> = [];

    reportInvariantsTo((failure) => failures.push(failure));

    expect(metaNumber("listing_queued", "two")).toBeNull();
    expect(failures).toEqual([
      { name: "meta_number", detail: { key: "listing_queued", value: "two" } },
    ]);
  });
});
