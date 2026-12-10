import { describe, expect, test } from "bun:test";

import { e2eSpecs, listedProjects, parseList, parseWorkspace, unitRuns } from "./flake-targets";
import type { Workspace } from "./flake-targets";

const WORKSPACES: ReadonlyArray<Workspace> = [
  { dir: "apps/server", vitest: true },
  { dir: "apps/e2e", vitest: false },
  { dir: "packages/royalty", vitest: true },
  { dir: "packages/room-server", vitest: true },
];

describe("e2eSpecs", () => {
  test("takes the changed Playwright specs, relative to apps/e2e", () => {
    expect(
      e2eSpecs([
        "apps/e2e/tests/royalty/deal.spec.ts",
        "apps/e2e/web-tests/sign-in.spec.ts",
        "apps/e2e/ports.test.ts",
        "apps/e2e/tests/royalty/helpers.ts",
        "packages/royalty/src/deal.test.ts",
      ]),
    ).toEqual(["tests/royalty/deal.spec.ts", "web-tests/sign-in.spec.ts"]);
  });

  test("leaves out the @pr-media captures, which no CI project runs", () => {
    expect(e2eSpecs(["apps/e2e/tests/pr-media/royalty.spec.ts"])).toEqual([]);
  });
});

describe("unitRuns", () => {
  test("runs a vitest workspace's changed tests with vitest, in the workspace", () => {
    expect(
      unitRuns(
        [
          "packages/royalty/src/deal.test.ts",
          "packages/royalty/src/ui/hand.test.tsx",
          "packages/royalty/src/deal.ts",
        ],
        WORKSPACES,
      ),
    ).toEqual([
      {
        cwd: "packages/royalty",
        command: ["bunx", "vitest", "run", "--retry=0", "src/deal.test.ts", "src/ui/hand.test.tsx"],
      },
    ]);
  });

  // apps/server's test-bun files each import the server with their own env; sharing one
  // module registry, the second file reused the first's server and its handshakes got 403s.
  test("runs bun:test files with bun test, each file isolated: scripts/, tools/, apps/e2e and apps/server's test-bun", () => {
    expect(
      unitRuns(
        [
          "scripts/gate-manifest.test.ts",
          "tools/oxlint/local/rule.test.ts",
          "apps/e2e/ports.test.ts",
          "apps/server/test-bun/room.test.ts",
        ],
        WORKSPACES,
      ),
    ).toEqual([
      {
        cwd: ".",
        command: [
          "bun",
          "test",
          "--isolate",
          "./scripts/gate-manifest.test.ts",
          "./tools/oxlint/local/rule.test.ts",
        ],
      },
      { cwd: "apps/e2e", command: ["bun", "test", "--isolate", "./ports.test.ts"] },
      { cwd: "apps/server", command: ["bun", "test", "--isolate", "./test-bun/room.test.ts"] },
    ]);
  });

  test("doesn't take a workspace for one whose name it starts with", () => {
    const runs = unitRuns(["packages/room-server-extra/a.test.ts"], WORKSPACES);

    expect(runs.map((run) => run.cwd)).toEqual(["."]);
  });

  test("is empty when no test file changed", () => {
    expect(unitRuns(["packages/royalty/src/deal.ts", "README.md"], WORKSPACES)).toEqual([]);
  });
});

describe("listedProjects", () => {
  test("names each project `playwright test --list --reporter=json` gave a test", () => {
    const list = {
      suites: [
        {
          suites: [{ specs: [{ tests: [{ projectName: "phone" }, { projectName: "phone" }] }] }],
          specs: [{ tests: [{ projectName: "rooms" }] }],
        },
        { specs: [{ tests: [{ projectName: "chromium" }] }] },
      ],
    };

    expect(listedProjects(parseList(JSON.stringify(list)))).toEqual(["chromium", "phone", "rooms"]);
  });

  test("refuses a report that isn't Playwright's list", () => {
    expect(() => parseList('{"suites":[{"specs":[{"tests":[{}]}]}]}')).toThrow();
  });

  test("is empty for a list with no tests", () => {
    expect(listedProjects(parseList('{"suites":[]}'))).toEqual([]);
  });
});

describe("parseWorkspace", () => {
  test("marks a workspace whose test script runs vitest", () => {
    expect(parseWorkspace("packages/royalty", '{"scripts":{"test":"vitest run"}}')).toEqual({
      dir: "packages/royalty",
      vitest: true,
    });
  });

  test("leaves one with no test script, or a bun one, to bun test", () => {
    expect(
      parseWorkspace("apps/e2e", '{"scripts":{"test:bun":"bun test ./a.test.ts"}}').vitest,
    ).toBe(false);
    expect(parseWorkspace("packages/config", "{}").vitest).toBe(false);
  });
});
