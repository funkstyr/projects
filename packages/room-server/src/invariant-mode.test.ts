import { afterEach, describe, expect, it, vi } from "vitest";

import { InvariantError, invariant, throwOnInvariants } from "@projects/room-protocol/invariant";

import { applyInvariantMode } from "./invariant-mode";

afterEach(() => {
  throwOnInvariants();
  vi.restoreAllMocks();
});

describe("applyInvariantMode", () => {
  it("logs invariant_failed at error level in production, and doesn't throw", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    applyInvariantMode("production");

    expect(invariant(false, "event_positions_contiguous", { newest: 4, appended: 6 })).toBe(false);
    expect(error).toHaveBeenCalledWith("invariant_failed", {
      invariant: "event_positions_contiguous",
      newest: 4,
      appended: 6,
    });
  });

  it.each(["development", "test"] as const)("throws in %s", (nodeEnv) => {
    applyInvariantMode("production");
    applyInvariantMode(nodeEnv);

    expect(() => invariant(false, "x")).toThrow(InvariantError);
  });
});
