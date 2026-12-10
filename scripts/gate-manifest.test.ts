import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

import {
  CI_NOT_GATES,
  ciDrift,
  ciInvocations,
  GATE,
  hookReport,
  stepsFor,
  unlistedCiSteps,
} from "./gate-manifest";
import type { GateStep } from "./gate-manifest";

const WORKFLOWS = join(import.meta.dir, "../.github/workflows");

const ACTIONS = join(import.meta.dir, "../.github/actions");

const stepsSchema = z.array(z.object({ run: z.string().optional() }).loose()).optional();

// A workflow's jobs, or a composite action's `runs`, as far as their steps' `run:` texts.
const runsFileSchema = z.object({
  jobs: z.record(z.string(), z.object({ steps: stepsSchema }).loose()).optional(),
  runs: z.object({ steps: stepsSchema }).loose().optional(),
});

// The `run:` scripts of every workflow's steps and every composite action's, by file.
function runScripts(): Record<string, Array<string>> {
  const files = [
    ...readdirSync(WORKFLOWS)
      .filter((file) => file.endsWith(".yml"))
      .map((file) => ({ name: file, path: join(WORKFLOWS, file) })),
    ...readdirSync(ACTIONS).map((dir) => ({
      name: `actions/${dir}`,
      path: join(ACTIONS, dir, "action.yml"),
    })),
  ];

  return Object.fromEntries(
    files.map(({ name, path }) => {
      const parsed = runsFileSchema.parse(Bun.YAML.parse(readFileSync(path, "utf8")));

      const steps = [
        ...Object.values(parsed.jobs ?? {}).flatMap((job) => job.steps ?? []),
        ...(parsed.runs?.steps ?? []),
      ];

      return [name, steps.flatMap((runStep) => (runStep.run === undefined ? [] : [runStep.run]))];
    }),
  );
}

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

  // The other direction: a gate added to a workflow by hand fails here until it has an entry.
  test("lists every bun step a workflow runs, as a gate step or as no gate", () => {
    expect(unlistedCiSteps(GATE, runScripts())).toEqual([]);
  });

  test("lists no step as no gate that no workflow runs any more", () => {
    const run = new Set(Object.values(runScripts()).flatMap((runs) => runs.flatMap(ciInvocations)));

    expect(Object.keys(CI_NOT_GATES).filter((script) => !run.has(script))).toEqual([]);
  });

  test("says why each listed step is no gate", () => {
    expect(Object.entries(CI_NOT_GATES).filter(([, why]) => why.trim() === "")).toEqual([]);
  });
});

describe("ciInvocations", () => {
  test("reads the script each bun command runs, after env assignments and inside shell blocks", () => {
    const run = [
      "bun install --frozen-lockfile",
      'MUTATION_SUMMARY="$GITHUB_STEP_SUMMARY" bun scripts/mutation.ts',
      'if [ -n "$PR" ]; then bun run check:ark; fi',
      "mkdir -p out && bun lint:budget",
      "(cd apps/e2e && bun e2e --project pages)",
    ].join("\n");

    expect(ciInvocations(run)).toEqual([
      "install",
      "scripts/mutation.ts",
      "check:ark",
      "lint:budget",
      "e2e",
    ]);
  });

  test("reads bun in a condition, negated, indented, after a quoted env value, or with flags", () => {
    const run = [
      "if bun check:a; then",
      "  bun check:b",
      "fi",
      "! bun check:c",
      'FOO="a b" bun check:d',
      "while bun check:e; do sleep 1; done",
      "if bun --filter rooms-worker deploy 2>&1 | tee deploy.log; then exit 0; fi",
    ].join("\n");

    expect(ciInvocations(run)).toEqual([
      "check:a",
      "check:b",
      "check:c",
      "check:d",
      "check:e",
      "deploy",
    ]);
  });

  test("ignores bun in prose: an echo, a comment", () => {
    expect(ciInvocations('echo "the bun needs a cache"\n# bun only: on push')).toEqual([]);
  });
});

describe("unlistedCiSteps", () => {
  test("names a bun step a workflow runs that is neither a gate step nor listed as no gate", () => {
    const runs = { "ci.yml": ["bun run lint", "bun install", "bun check:new-thing"] };

    expect(unlistedCiSteps([step({})], runs)).toEqual([
      "ci.yml runs `bun check:new-thing`, which isn't in the gate manifest (GATE) or CI_NOT_GATES",
    ]);
  });

  test("names a gate step a workflow runs that the manifest gives to another workflow", () => {
    const runs = { "other.yml": ["bun run lint"] };

    expect(unlistedCiSteps([step({})], runs)).toEqual([
      "other.yml runs `bun lint`, which isn't in the gate manifest (GATE) or CI_NOT_GATES",
    ]);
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
