import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

import { mutationPlan } from "./mutation-plan";

describe("mutationPlan", () => {
  test("names the listed modules whose code or tests a PR changed", () => {
    expect(
      mutationPlan([
        "packages/royalty/src/engine.test.ts",
        "packages/tic-tac-toe/src/engine.ts",
        "README.md",
      ]),
    ).toBe("royalty/engine,tic-tac-toe/engine");
  });

  test("is empty when the PR changed no listed module, so the job skips", () => {
    expect(mutationPlan(["README.md", ".github/workflows/ci.yml", "apps/web/src/main.tsx"])).toBe(
      "",
    );
  });
});

const jobSchema = z
  .object({
    needs: z.union([z.string(), z.array(z.string())]).optional(),
    if: z.string().optional(),
    outputs: z.record(z.string(), z.string()).optional(),
  })
  .loose();

const workflowSchema = z.object({
  on: z.object({ pull_request: z.object({ types: z.array(z.string()) }) }).loose(),
  jobs: z.record(z.string(), jobSchema),
});

const workflow = workflowSchema.parse(
  Bun.YAML.parse(
    readFileSync(path.join(import.meta.dir, "../.github/workflows/mutation.yml"), "utf8"),
  ),
);

describe("mutation.yml on a pull request", () => {
  test("runs on every PR, not only a labelled one", () => {
    expect(workflow.on.pull_request.types).toEqual(["opened", "synchronize", "reopened"]);
  });

  test("plans first, and runs mutation only for the modules the plan names", () => {
    expect(workflow.jobs["plan"]?.outputs?.["modules"]).toBeDefined();
    expect(workflow.jobs["mutation"]?.needs).toBe("plan");
    expect(workflow.jobs["mutation"]?.if).toContain("needs.plan.outputs.modules != ''");
  });

  // A push that drops the PR's last listed-module change must not leave old scores standing.
  test("still runs the comment job when mutation skips, to mark an old comment out of date", () => {
    const comment = workflow.jobs["mutation-comment"];

    expect(comment?.needs).toEqual(["plan", "mutation"]);
    expect(comment?.if).not.toContain("needs.mutation.result != 'skipped'");
  });
});
