import { describe, expect, it } from "vitest";

import { daysOf } from "./analytics-sql";

describe("daysOf", () => {
  it("takes a whole number of days, 1 or more", () => {
    expect(["7", "30", "1"].map(daysOf)).toEqual([7, 30, 1]);
  });

  it("refuses zero, negatives, fractions and words", () => {
    expect(["0", "-3", "1.5", "week", ""].map(daysOf)).toEqual([null, null, null, null, null]);
  });
});
