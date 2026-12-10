import { describe, expect, test } from "bun:test";

import { gateClosure, gateRoots, scriptPaths } from "./gate-closure";
import type { ReadFile } from "./gate-closure";

const tree =
  (files: Record<string, string>): ReadFile =>
  (path) =>
    files[path];

describe("scriptPaths", () => {
  test("finds root and app scripts in a command line, not lookalikes", () => {
    expect(
      scriptPaths(
        'bun scripts/gate.ts check && bun apps/rooms-worker/scripts/check-bundle.ts; echo "noscripts/x.ts"',
      ),
    ).toEqual(["scripts/gate.ts", "apps/rooms-worker/scripts/check-bundle.ts"]);
  });

  test("finds a path after a directory variable, and skips a test file a comment names", () => {
    expect(scriptPaths('bun "$ROOT/scripts/guard.ts" # see scripts/guard.test.ts')).toEqual([
      "scripts/guard.ts",
    ]);
  });

  test("drops a sentence's trailing period", () => {
    expect(scriptPaths("runs scripts/shell-writes.ts.")).toEqual(["scripts/shell-writes.ts"]);
  });
});

describe("gateRoots", () => {
  test("takes each manifest step's package script or script path, and every caller's scripts", () => {
    const read = tree({
      "package.json": JSON.stringify({
        scripts: {
          "check:exports": "bun scripts/check-exports.ts",
          preview: "bun scripts/preview.ts",
        },
      }),
      "lefthook.yml": "run: scripts/pre-commit-oxlint.sh",
      ".github/workflows/ci.yml": "run: bun scripts/coverage.ts",
    });

    // The CI-only steps name their script directly (`scripts/check-pr-title.ts`).
    expect(gateRoots(read)).toEqual([
      "scripts/ai-review-gate.ts",
      "scripts/bundle-report.ts",
      "scripts/check-exports.ts",
      "scripts/check-pr-title.ts",
      "scripts/coverage.ts",
      "scripts/mutation.ts",
      "scripts/pre-commit-oxlint.sh",
      "scripts/risk-gate.ts",
    ]);
  });
});

describe("gateClosure", () => {
  test("follows relative imports across folders, once each, and ignores packages", () => {
    const read = tree({
      "scripts/gate.ts": 'import { GATE } from "./gate-manifest";\nimport { z } from "zod";',
      "scripts/gate-manifest.ts": "export const GATE = [];",
      "apps/rooms-worker/scripts/check-bundle.ts":
        'import { WORKER } from "../../../scripts/server-safe-modules";\nimport "./side-effect";',
      "apps/rooms-worker/scripts/side-effect.ts":
        'import { GATE } from "../../../scripts/gate-manifest";',
      "scripts/server-safe-modules.ts": "",
    });

    expect(
      gateClosure(["scripts/gate.ts", "apps/rooms-worker/scripts/check-bundle.ts"], read),
    ).toEqual([
      "apps/rooms-worker/scripts/check-bundle.ts",
      "apps/rooms-worker/scripts/side-effect.ts",
      "scripts/gate-manifest.ts",
      "scripts/gate.ts",
      "scripts/server-safe-modules.ts",
    ]);
  });

  test("keeps a missing root and a shell script without reading imports from it", () => {
    expect(
      gateClosure(
        ["scripts/gone.ts", "scripts/hook.sh"],
        tree({ "scripts/hook.sh": 'from "./x"' }),
      ),
    ).toEqual(["scripts/gone.ts", "scripts/hook.sh"]);
  });
});
