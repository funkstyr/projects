import { describe, expect, test } from "bun:test";

import { checkBudget, countSuppressions, renderBudget, toBudget } from "./suppression-budget";

describe("countSuppressions", () => {
  test("counts each rule a directive turns off, once per directive", () => {
    expect(
      countSuppressions([
        "disables local/no-test-sleep",
        "disables local/no-test-sleep,typescript/no-explicit-any",
        "disables (all)",
      ]),
    ).toEqual({ "local/no-test-sleep": 2, "typescript/no-explicit-any": 1, "(all)": 1 });
  });

  test("counts a rule under one name however a directive spells it", () => {
    expect(
      countSuppressions([
        "disables no-await-in-loop",
        "disables eslint/no-await-in-loop",
        "disables @typescript-eslint/no-unused-vars",
        "disables typescript/no-unused-vars",
      ]),
    ).toEqual({ "no-await-in-loop": 2, "typescript/no-unused-vars": 2 });
  });
});

describe("checkBudget", () => {
  const budget = { "local/no-test-sleep": 2, "no-console": 1 };

  test("passes counts that match the budget", () => {
    expect(checkBudget(budget, { "local/no-test-sleep": 2, "no-console": 1 })).toEqual({
      over: [],
      under: [],
    });
  });

  test("fails a rule suppressed more often than its budget, or one with no budget", () => {
    expect(
      checkBudget(budget, { "local/no-test-sleep": 3, "no-console": 1, "react/no-danger": 1 }),
    ).toEqual({
      over: [
        { rule: "local/no-test-sleep", budget: 2, count: 3 },
        { rule: "react/no-danger", budget: 0, count: 1 },
      ],
      under: [],
    });
  });

  test("lists a rule suppressed less often, or no longer at all, as under", () => {
    expect(checkBudget(budget, { "local/no-test-sleep": 1 })).toEqual({
      over: [],
      under: [
        { rule: "local/no-test-sleep", budget: 2, count: 1 },
        { rule: "no-console", budget: 1, count: 0 },
      ],
    });
  });
});

describe("toBudget", () => {
  test("sorts the rules, so an update rewrites the file in a stable order", () => {
    expect(Object.keys(toBudget({ b: 1, a: 2, "(all)": 1 }))).toEqual(["(all)", "a", "b"]);
  });
});

describe("renderBudget", () => {
  test("names each rule over its budget and says how to lower one instead", () => {
    const text = renderBudget({
      over: [{ rule: "local/no-test-sleep", budget: 2, count: 3 }],
      under: [],
    });

    expect(text).toContain("local/no-test-sleep: 3 suppressions, budget 2");
    expect(text).toContain("fix the code");
  });

  test("prompts the update command when a count fell", () => {
    const text = renderBudget({
      over: [],
      under: [{ rule: "no-console", budget: 1, count: 0 }],
    });

    expect(text).toContain("no-console: 0 suppressions, budget 1");
    expect(text).toContain("bun lint:budget:update");
  });
});
