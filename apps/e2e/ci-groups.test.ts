import { type } from "arktype";
import { describe, expect, test } from "bun:test";

import config from "./playwright.config";

// CI runs the suite as parallel jobs, one per group of Playwright projects
// (ci.yml's e2e-shard matrix, E2E_PROJECTS). A project in no group never runs
// in CI and its specs never reach the quality report; one in two groups runs
// twice. Read from the files themselves, so neither list is copied here.
const ciWorkflow = type({
  jobs: {
    "e2e-shard": {
      strategy: { matrix: { include: type({ group: "string", projects: "string" }).array() } },
    },
  },
});

const ci = ciWorkflow.assert(
  Bun.YAML.parse(await Bun.file(new URL("../../.github/workflows/ci.yml", import.meta.url)).text()),
);

const groups = ci.jobs["e2e-shard"].strategy.matrix.include;

const projectNames = (config.projects ?? []).map((project) => project.name ?? "");

describe("ci.yml's e2e groups", () => {
  test("run every Playwright project exactly once", () => {
    const grouped = groups.flatMap((group) => group.projects.split(","));

    expect(grouped.toSorted()).toEqual(projectNames.toSorted());
  });

  test("have distinct names, which key their reports and artifacts", () => {
    const names = groups.map((group) => group.group);

    expect(new Set(names).size).toBe(names.length);
  });
});
