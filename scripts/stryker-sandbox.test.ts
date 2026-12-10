import { afterEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { SANDBOX, sweepSandboxes } from "./stryker-sandbox";

const roots: Array<string> = [];

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

// A checkout with a leftover sandbox in each named package.
function checkout(...pkgs: Array<string>): string {
  const root = mkdtempSync(path.join(tmpdir(), "stryker-sandbox-"));

  roots.push(root);

  for (const pkg of pkgs) {
    mkdirSync(path.join(root, pkg, SANDBOX, "sandbox-1"), { recursive: true });
    writeFileSync(path.join(root, pkg, SANDBOX, "sandbox-1", "engine.test.ts"), "copy");
  }

  return root;
}

const module = (pkg: string, inPlace = false) => ({
  name: pkg,
  pkg,
  mutate: [],
  watch: [],
  inPlace,
});

describe("sweepSandboxes", () => {
  // A copy run's sandbox holds only copies: safe to delete, and vitest would collect its tests.
  test("removes a copy run's leftover sandbox", () => {
    const root = checkout("packages/royalty");

    const swept = sweepSandboxes(root, [module("packages/royalty")]);

    expect(swept).toEqual({ removed: ["packages/royalty"], kept: [] });
    expect(existsSync(path.join(root, "packages/royalty", SANDBOX))).toBe(false);
  });

  // An in-place run mutates the real sources and backs them up in its sandbox until Stryker
  // restores them, so a leftover one may hold the only copy of the original code.
  test("keeps an in-place run's leftover sandbox, and names it", () => {
    const root = checkout("packages/room-server");

    const swept = sweepSandboxes(root, [module("packages/room-server", true)]);

    expect(swept).toEqual({ removed: [], kept: ["packages/room-server"] });
    expect(existsSync(path.join(root, "packages/room-server", SANDBOX))).toBe(true);
  });

  // Stryker restores the sources and deletes its backup on an interrupt, but leaves the folder.
  test("removes an in-place run's sandbox once it is empty", () => {
    const root = checkout();

    mkdirSync(path.join(root, "packages/room-server", SANDBOX), { recursive: true });

    const swept = sweepSandboxes(root, [module("packages/room-server", true)]);

    expect(swept).toEqual({ removed: ["packages/room-server"], kept: [] });
    expect(existsSync(path.join(root, "packages/room-server", SANDBOX))).toBe(false);
  });

  // In place, Stryker's vitest runner also writes `stryker-setup-<n>.js` into the package
  // itself, removed only when a run finishes normally.
  test("removes the vitest runner's setup files an in-place run left in the package", () => {
    const root = checkout();
    const pkg = path.join(root, "packages/room-server");

    mkdirSync(pkg, { recursive: true });
    writeFileSync(path.join(pkg, "stryker-setup-0.js"), "setup");
    writeFileSync(path.join(pkg, "stryker-setup-12.js"), "setup");
    writeFileSync(path.join(pkg, "stryker.conf.js"), "a person's file");

    sweepSandboxes(root, [module("packages/room-server", true)]);

    expect(readdirSync(pkg)).toEqual(["stryker.conf.js"]);
  });

  test("looks at each package once, and skips one with no sandbox", () => {
    const root = checkout("packages/royalty");

    const swept = sweepSandboxes(root, [
      module("packages/royalty"),
      module("packages/royalty"),
      module("packages/tic-tac-toe"),
    ]);

    expect(swept).toEqual({ removed: ["packages/royalty"], kept: [] });
  });
});
