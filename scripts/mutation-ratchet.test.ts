import { describe, expect, test } from "bun:test";

import {
  checkMutationRatchet,
  mutationScore,
  renderMutationSection,
  toMutationBaseline,
  touchedModules,
} from "./mutation-ratchet";
import type { MutationModule } from "./mutation-ratchet";

describe("mutationScore", () => {
  test("counts killed and timed-out mutants out of those that ran or had no test", () => {
    const statuses = ["Killed", "Killed", "Timeout", "Survived", "NoCoverage"];

    expect(mutationScore(statuses)).toBe(60);
  });

  test("leaves out compile errors, runtime errors and ignored mutants", () => {
    expect(mutationScore(["Killed", "CompileError", "RuntimeError", "Ignored"])).toBe(100);
  });

  test("is null when nothing counted", () => {
    expect(mutationScore(["Ignored"])).toBeNull();
    expect(mutationScore([])).toBeNull();
  });
});

describe("checkMutationRatchet", () => {
  test("passes a module at or above its baseline", () => {
    expect(checkMutationRatchet({ a: 80 }, { a: 80 })).toEqual({ regressions: [], unrecorded: [] });
    expect(checkMutationRatchet({ a: 80 }, { a: 91.5 }).regressions).toEqual([]);
  });

  test("fails a module below its baseline", () => {
    expect(checkMutationRatchet({ a: 80, b: 50 }, { a: 79.99, b: 60 }).regressions).toEqual([
      { module: "a", baseline: 80, current: 79.99 },
    ]);
  });

  test("judges only the modules the run scored", () => {
    expect(checkMutationRatchet({ a: 80, b: 99 }, { a: 85 })).toEqual({
      regressions: [],
      unrecorded: [],
    });
  });

  test("names a scored module the baseline doesn't record", () => {
    expect(checkMutationRatchet({}, { a: 12 })).toEqual({ regressions: [], unrecorded: ["a"] });
  });
});

describe("toMutationBaseline", () => {
  test("records each scored module floored to two decimals and keeps the rest, sorted", () => {
    expect(toMutationBaseline({ z: 70, a: 10 }, { m: 81.239, a: 12.5 })).toEqual({
      a: 12.5,
      m: 81.23,
      z: 70,
    });
    expect(Object.keys(toMutationBaseline({ z: 1 }, { a: 2 }))).toEqual(["a", "z"]);
  });

  test("writes a baseline its own run passes", () => {
    const current = { a: 66.666666 };

    expect(checkMutationRatchet(toMutationBaseline({}, current), current).regressions).toEqual([]);
  });
});

describe("touchedModules", () => {
  const engine: MutationModule = {
    name: "royalty/engine",
    pkg: "packages/royalty",
    mutate: ["src/engine.ts"],
    watch: ["src/engine.ts", "src/engine*.test.ts"],
  };

  const step: MutationModule = {
    name: "room-server/room-step",
    pkg: "packages/room-server",
    mutate: ["src/room-step.ts"],
    watch: ["src/room-step.ts", "src/room-step*.test.ts"],
  };

  test("picks the modules whose source or tests changed", () => {
    const changed = ["packages/royalty/src/engine.properties.test.ts", "README.md"];

    expect(touchedModules([engine, step], changed).map((m) => m.name)).toEqual(["royalty/engine"]);
  });

  test("ignores other files in the same package", () => {
    expect(touchedModules([engine], ["packages/royalty/src/royalty-room.tsx"])).toEqual([]);
  });
});

describe("renderMutationSection", () => {
  test("passes, with a row per scored module against its baseline", () => {
    const section = renderMutationSection({ a: 80, b: 50 }, { a: 82.5 });

    expect(section.status).toBe("pass");
    expect(section.detail).toBe("1 module");
    expect(section.body).toContain("| a | 82.50% | 80.00% | +2.50 |");
    expect(section.body).not.toContain("| b |");
  });

  test("fails when a module drops below its baseline, marking it", () => {
    const section = renderMutationSection({ a: 80 }, { a: 75 });

    expect(section).toMatchObject({ status: "fail", detail: "1 below baseline" });
    expect(section.body).toContain("| a | 75.00% | 80.00% | -5.00 ❌ |");
  });

  test("warns about a module with no baseline", () => {
    const section = renderMutationSection({}, { a: 40 });

    expect(section.status).toBe("warn");
    expect(section.body).toContain("| a | 40.00% | — | new |");
    expect(section.body).toContain("Not in mutation-baseline.json yet: a");
  });

  test("says so when no watched module changed", () => {
    expect(renderMutationSection({ a: 1 }, {})).toMatchObject({
      status: "pass",
      detail: "0 modules",
      body: "### Mutation\n\nNo watched module changed.\n",
    });
  });
});
