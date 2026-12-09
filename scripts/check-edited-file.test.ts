import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { editTarget } from "./check-edited-file";

const ROOT = path.resolve(import.meta.dir, "..");

// Every tsconfig.json exists, as far as editTarget asks.
const exists = (file: string): boolean => file.endsWith("/tsconfig.json");

type HookRun = { code: number; stderr: string };

describe("editTarget", () => {
  test("checks a package source file against the nearest tsconfig", () => {
    expect(editTarget(`${ROOT}/packages/tic-tac-toe/src/engine.ts`, ROOT, exists)).toEqual({
      file: "packages/tic-tac-toe/src/engine.ts",
      tsconfig: "packages/tic-tac-toe/src/tsconfig.json",
    });
  });

  test("lints a file outside any workspace but typechecks nothing, as the gate does", () => {
    expect(editTarget(`${ROOT}/scripts/coverage.ts`, ROOT, exists)).toEqual({
      file: "scripts/coverage.ts",
      tsconfig: null,
    });
  });

  test("skips files that aren't code, generated files and files outside the tree", () => {
    const skipped = [
      `${ROOT}/packages/api/CLAUDE.md`,
      `${ROOT}/package.json`,
      `${ROOT}/apps/web/src/routeTree.gen.ts`,
      `${ROOT}/packages/spacetraders-api/src/gen/types.ts`,
      `${ROOT}/apps/rooms-worker/src/worker-configuration.d.ts`,
      `${ROOT}/packages/db/src/migrations/meta/x.ts`,
      `${ROOT}/packages/royalty/dist/index.js`,
      "/elsewhere/a.ts",
    ];

    expect(skipped.map((file) => editTarget(file, ROOT, exists))).toEqual(skipped.map(() => null));
  });
});

// The hook end to end: oxlint, oxfmt and tsc for real, on a probe file in a folder of its
// own (with its own tsconfig) inside a workspace but outside its src/, so no package's
// tests or coverage running alongside ever see it.
describe("check-edited-file hook", () => {
  const dir = path.join(ROOT, "packages/tic-tac-toe", `.edit-hook-probe-${process.pid}`);
  const probe = path.join(dir, "probe.ts");

  beforeAll(() => {
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      path.join(dir, "tsconfig.json"),
      JSON.stringify({ extends: "../../../tsconfig.json", include: ["probe.ts"] }),
    );
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const runHook = (file: string): HookRun => {
    const proc = Bun.spawnSync(["bun", path.join(ROOT, "scripts/check-edited-file.ts")], {
      stdin: Buffer.from(JSON.stringify({ cwd: ROOT, tool_input: { file_path: file } })),
    });

    return { code: proc.exitCode, stderr: proc.stderr.toString() };
  };

  // oxlint-disable-next-line local/no-test-timeout-override -- runs oxlint and tsc over a temp checkout
  test("reports a lint error an edit introduces", () => {
    writeFileSync(probe, "export function probe(value: any): number {\n  return value;\n}\n");

    const { code, stderr } = runHook(probe);

    expect(code).toBe(2);
    expect(stderr).toContain("no-explicit-any");
  }, 30_000);

  // oxlint-disable-next-line local/no-test-timeout-override -- runs oxlint and tsc over a temp checkout
  test("reports a type error an edit introduces", () => {
    writeFileSync(probe, 'export const probe: number = "not a number";\n');

    const { code, stderr } = runHook(probe);

    expect(code).toBe(2);
    expect(stderr).toContain("TS2322");
  }, 30_000);

  // oxlint-disable-next-line local/no-test-timeout-override -- runs oxlint and tsc over a temp checkout
  test("passes a clean edit", () => {
    writeFileSync(probe, "export const probe = 1;\n");

    expect(runHook(probe)).toEqual({ code: 0, stderr: "" });
  }, 30_000);

  test("runs nothing for a markdown edit", () => {
    const started = performance.now();

    expect(runHook(path.join(ROOT, "packages/tic-tac-toe/CLAUDE.md"))).toEqual({
      code: 0,
      stderr: "",
    });
    expect(performance.now() - started).toBeLessThan(1000);
  });
});
