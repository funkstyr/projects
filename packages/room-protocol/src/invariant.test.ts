import { afterEach, describe, expect, it } from "vitest";

import { InvariantError, invariant, reportInvariantsTo, throwOnInvariants } from "./invariant";
import type { InvariantFailure } from "./invariant";

afterEach(() => {
  throwOnInvariants();
});

describe("invariant", () => {
  it("answers true and does nothing when the condition holds", () => {
    expect(invariant(true, "holds")).toBe(true);
  });

  // Tests, dev and Previews: a broken invariant stops the step.
  it("throws by default, naming the invariant and its detail", () => {
    expect(() => invariant(false, "positions_contiguous", { newest: 4, appended: 6 })).toThrow(
      InvariantError,
    );

    expect(() => invariant(false, "positions_contiguous", { newest: 4 })).toThrow(
      /positions_contiguous.*"newest":4/,
    );
  });

  // Production: the host logs `invariant_failed` and carries on.
  it("reports and answers false instead of throwing once a host asks for it", () => {
    const failures: Array<InvariantFailure> = [];

    reportInvariantsTo((failure) => failures.push(failure));

    expect(invariant(false, "meta_number", { key: "refresh_at", value: "soon" })).toBe(false);
    expect(failures).toEqual([
      { name: "meta_number", detail: { key: "refresh_at", value: "soon" } },
    ]);
  });

  it("throws again after throwOnInvariants", () => {
    reportInvariantsTo(() => undefined);
    throwOnInvariants();

    expect(() => invariant(false, "x")).toThrow(InvariantError);
  });
});
