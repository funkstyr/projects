import { describe, expect, it } from "vitest";

import { INTENT_QUERIES, isIntentReport } from "./intent-queries";

describe("INTENT_QUERIES", () => {
  const entries = Object.entries(INTENT_QUERIES);

  it("reports the whole Worker, each intent kind and each rejection reason", () => {
    expect(Object.keys(INTENT_QUERIES).toSorted()).toEqual(["by-intent", "overall", "reasons"]);
  });

  it.each(entries)("%s reads v1 rows of room_intent over the asked window", (_name, query) => {
    const sql = query(14);

    expect(sql).toContain("FROM room_intent");
    expect(sql).toContain("blob5 = 'v1'");
    expect(sql).toContain("INTERVAL '14' DAY");
  });

  it.each(entries)("%s weights rows by their sample interval", (_name, query) => {
    expect(query(7)).toContain("SUM(_sample_interval)");
  });

  it.each(["overall", "by-intent"] as const)(
    "%s gives the rejection ratio and the weighted p95 latency",
    (name) => {
      const sql = INTENT_QUERIES[name](7);

      expect(sql).toContain(
        "SUM(if(blob3 = 'rejected', _sample_interval, 0)) / SUM(_sample_interval)",
      );
      expect(sql).toContain("quantileExactWeighted(0.95)(double1, _sample_interval)");
    },
  );

  it("groups by intent kind and by reason where asked", () => {
    expect(INTENT_QUERIES["by-intent"](7)).toContain("GROUP BY intent_kind");
    expect(INTENT_QUERIES.reasons(7)).toContain("blob3 = 'rejected'");
    expect(INTENT_QUERIES.reasons(7)).toContain("GROUP BY reason");
  });

  it.each(entries)("%s uses the documented Analytics Engine function forms", (_name, query) => {
    const sql = query(7);

    expect(sql).not.toContain("quantileWeighted(");
    expect(sql).not.toMatch(/\bIF\(/);
  });
});

describe("isIntentReport", () => {
  it("knows its reports and nothing else", () => {
    expect([isIntentReport("overall"), isIntentReport("toString")]).toEqual([true, false]);
  });
});
