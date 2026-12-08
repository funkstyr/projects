import { describe, expect, test } from "bun:test";

import {
  checkChangedFiles,
  isTypesOnly,
  NO_EXECUTABLE_CODE,
  repoPath,
  selectChangedSources,
} from "./coverage-floor";
import type { CoveragePolicy, FileCoverage } from "./coverage-floor";

const policy: CoveragePolicy = {
  minLinePct: 60,
  exempt: [
    { pattern: "apps/*/src/routes/**", reason: "route wiring" },
    { pattern: "**/*.gen.ts", reason: "generated" },
  ],
  uncoveredWorkspaces: [{ workspace: "packages/db", reason: "schema, exercised by every suite" }],
};

const noTypesOnly = (): boolean => false;

const endsInTypes = (file: string): boolean => file.endsWith("types.ts");

const covered = (linePct: number, statements = 10): FileCoverage => ({ linePct, statements });

describe("selectChangedSources", () => {
  test("keeps ts and tsx files under any workspace's src/, coverage or not", () => {
    const changed = [
      "packages/royalty/src/engine.ts",
      "apps/web/src/components/a/b.tsx",
      "apps/server/src/new.ts",
    ];

    expect(selectChangedSources(changed)).toEqual([
      "apps/server/src/new.ts",
      "apps/web/src/components/a/b.tsx",
      "packages/royalty/src/engine.ts",
    ]);
  });

  test("drops tests, test utils and declaration files", () => {
    const changed = [
      "packages/royalty/src/engine.test.ts",
      "packages/royalty/src/seat/seat.spec.tsx",
      "packages/royalty/src/__tests__/helpers.ts",
      "packages/royalty/src/_test-utils.ts",
      "packages/royalty/src/env.d.ts",
    ];

    expect(selectChangedSources(changed)).toEqual([]);
  });

  test("drops files outside src/ and non-ts files", () => {
    const changed = [
      "packages/royalty/vitest.config.ts",
      "packages/royalty/src/styles.css",
      "scripts/coverage.ts",
    ];

    expect(selectChangedSources(changed)).toEqual([]);
  });
});

describe("checkChangedFiles", () => {
  test("passes a file at the floor and fails one below it", () => {
    const coverage = new Map([
      ["a/src/at.ts", covered(60)],
      ["a/src/below.ts", covered(59.99)],
    ]);

    expect(
      checkChangedFiles(["a/src/at.ts", "a/src/below.ts"], coverage, policy, noTypesOnly),
    ).toEqual([
      { file: "a/src/at.ts", status: "pass", linePct: 60 },
      { file: "a/src/below.ts", status: "fail", linePct: 59.99 },
    ]);
  });

  test("exempts a file matching a listed pattern, with its reason, whatever its coverage", () => {
    const file = "apps/web/src/routes/index.tsx";

    expect(checkChangedFiles([file], new Map([[file, covered(0)]]), policy, noTypesOnly)).toEqual([
      { file, status: "exempt", reason: "route wiring" },
    ]);
  });

  test("exempts a file whose coverage entry has no statements", () => {
    const coverage = new Map([["a/src/types.ts", covered(100, 0)]]);

    expect(checkChangedFiles(["a/src/types.ts"], coverage, policy, noTypesOnly)).toEqual([
      { file: "a/src/types.ts", status: "exempt", reason: NO_EXECUTABLE_CODE },
    ]);
  });

  test("fails a file no test loaded, unless it is types-only or its workspace is listed", () => {
    const files = ["apps/server/src/new.ts", "apps/server/src/types.ts", "packages/db/src/a.ts"];
    expect(checkChangedFiles(files, new Map(), policy, endsInTypes)).toEqual([
      { file: "apps/server/src/new.ts", status: "fail", linePct: 0 },
      { file: "apps/server/src/types.ts", status: "exempt", reason: NO_EXECUTABLE_CODE },
      {
        file: "packages/db/src/a.ts",
        status: "exempt",
        reason: "schema, exercised by every suite",
      },
    ]);
  });
});

describe("isTypesOnly", () => {
  test("is true for a module of types, interfaces and type imports", () => {
    const source = [
      'import type { A } from "./a";',
      "export type B = A | null;",
      "export interface C { b: B }",
      "",
    ].join("\n");

    expect(isTypesOnly(source, "a.ts")).toBe(true);
  });

  test("is false once the module has any runtime code", () => {
    expect(isTypesOnly("export type A = 1;\nexport const a: A = 1;\n", "a.ts")).toBe(false);
    expect(isTypesOnly("export enum E { A }\n", "a.ts")).toBe(false);
    expect(isTypesOnly("export const C = () => <div />;\n", "c.tsx")).toBe(false);
  });
});

describe("repoPath", () => {
  test("cuts an absolute path at its workspace dir, whichever checkout wrote it", () => {
    expect(repoPath("/ci/projects/packages/royalty/src/engine.ts", "packages/royalty")).toBe(
      "packages/royalty/src/engine.ts",
    );
    expect(repoPath("/dev/projects/.claude/worktrees/x/apps/web/src/a.tsx", "apps/web")).toBe(
      "apps/web/src/a.tsx",
    );
  });
});
