import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { ciDrift, GATE, hookReport, stepsFor } from "./gate-manifest";
import type { GateStep } from "./gate-manifest";

const WORKFLOWS = join(import.meta.dir, "../.github/workflows");

// Every workflow's text, by file name.
function workflows(): Record<string, string> {
  return Object.fromEntries(
    readdirSync(WORKFLOWS)
      .filter((file) => file.endsWith(".yml"))
      .map((file) => [file, readFileSync(join(WORKFLOWS, file), "utf8")]),
  );
}

const step = (overrides: Partial<GateStep>): GateStep => ({
  name: "bun lint",
  command: ["lint"],
  hook: 60,
  check: true,
  ci: "ci.yml",
  ...overrides,
});

describe("the gate manifest", () => {
  test("runs in `bun check` exactly the steps the old `&&` chain did, in its order", () => {
    expect(stepsFor("check").map((s) => `bun ${s.command.join(" ")}`)).toEqual([
      "bun check-types",
      "bun lint",
      "bun lint:budget",
      "bun lint:ratchet",
      "bun format",
      "bun run knip",
      "bun run sherif",
      "bun check:exports",
      "bun check:claude-md",
      "bun check:wire-fixtures",
      "bun check:route-parity",
      "bun check:spacetraders-gen",
      "bun run test",
      "bun run build",
      "bun check:worker-bundle",
      "bun check:ark",
      "bun run doctor",
      "bun db:check",
    ]);
  });

  test("runs in the Stop hook the checks it ran before", () => {
    expect(
      stepsFor("hook")
        .map((s) => s.command.at(-1) ?? "")
        .toSorted((a, b) => a.localeCompare(b)),
    ).toEqual(
      [
        "lint",
        "lint:budget",
        "lint:ratchet",
        "format",
        "check-types",
        "test",
        "doctor",
        "knip",
        "sherif",
        "check:exports",
        "check:claude-md",
        "check:route-parity",
      ].toSorted((a, b) => a.localeCompare(b)),
    );
  });

  test("says why wherever a step is left out of a surface", () => {
    const unexplained = GATE.filter(
      (s) => (s.hook === false || !s.check || s.ci === false) && (s.why ?? "") === "",
    );

    expect(unexplained.map((s) => s.name)).toEqual([]);
  });

  test("has every CI-required step in its workflow", () => {
    expect(ciDrift(GATE, workflows())).toEqual([]);
  });
});

describe("ciDrift", () => {
  const ci = `jobs:
  static:
    steps:
      - name: Lint
        run: bun run lint
      - name: Test
        run: |
          read -ra filters <<< "$TEST_FILTER"
          bun run test "\${filters[@]}"
`;

  test("accepts `bun x` and `bun run x` for the same script, inside a multi-line run", () => {
    const steps = [step({}), step({ name: "bun run test", command: ["run", "test"] })];

    expect(ciDrift(steps, { "ci.yml": ci })).toEqual([]);
  });

  test("names a CI-required step whose command is gone from its workflow", () => {
    const withoutLint = ci.replace("run: bun run lint", "run: echo skipped");

    expect(ciDrift([step({})], { "ci.yml": withoutLint })).toEqual([
      "bun lint: no `bun lint` (or `bun run lint`) in .github/workflows/ci.yml",
    ]);
  });

  test("doesn't take a longer script name for the step's", () => {
    const testBunOnly = ci.replace('bun run test "${filters[@]}"', "bun run test:bun");

    expect(
      ciDrift([step({ name: "bun run test", command: ["run", "test"] })], {
        "ci.yml": testBunOnly,
      }),
    ).toHaveLength(1);
  });

  test("names a step whose workflow is missing", () => {
    expect(ciDrift([step({ ci: "gone.yml" })], { "ci.yml": ci })).toEqual([
      "bun lint: no workflow .github/workflows/gone.yml",
    ]);
  });

  test("ignores steps CI doesn't run", () => {
    expect(ciDrift([step({ ci: false, why: "hook only" })], {})).toEqual([]);
  });
});

describe("hookReport", () => {
  test("is empty when every step passed", () => {
    expect(hookReport([{ step: step({}), ok: true, output: "fine" }])).toBe("");
  });

  test("gives each failed step its heading and the tail of its output", () => {
    const output = Array.from({ length: 70 }, (_, i) => `line ${i + 1}`).join("\n");

    const report = hookReport([
      { step: step({ name: "bun lint (oxlint)", hook: 2 }), ok: false, output },
      { step: step({ name: "bun format" }), ok: true, output: "" },
    ]);

    expect(report).toBe("\n=== bun lint (oxlint) failed ===\nline 69\nline 70\n");
  });
});
