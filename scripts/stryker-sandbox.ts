// Leftover StrykerJS sandboxes (`.stryker-tmp`), which an interrupted or killed mutation run can
// leave in a package. Vitest's presets exclude them, but they still take disk and confuse a
// search. scripts/mutation.ts sweeps them at start and after an interrupt.
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

import type { MutationModule } from "./mutation-ratchet";

// The `tempDirName` scripts/mutation.ts gives Stryker, under each module's package.
export const SANDBOX = ".stryker-tmp";

export type Swept = { removed: Array<string>; kept: Array<string> };

// The setup files Stryker's vitest runner writes into an in-place run's package (`stryker-setup-
// <n>.js`), deleted only when a run finishes normally. Generated, never a person's file.
const RUNNER_SETUP = /^stryker-setup-\d+\.js$/;

function removeRunnerSetupFiles(pkgDir: string): void {
  if (!existsSync(pkgDir)) {
    return;
  }

  for (const file of readdirSync(pkgDir)) {
    if (RUNNER_SETUP.test(file)) {
      rmSync(path.join(pkgDir, file), { force: true });
    }
  }
}

// Removes each package's leftover sandbox and an in-place run's vitest setup files, but keeps an
// in-place run's sandbox: Stryker mutates the real sources then, and keeps their backups in the
// sandbox until it restores them, so a leftover one with anything in it may hold the only copy
// of the original code. Those are kept and named; an empty one (restored) goes.
export function sweepSandboxes(root: string, modules: ReadonlyArray<MutationModule>): Swept {
  const inPlace = new Map<string, boolean>();

  for (const m of modules) {
    inPlace.set(m.pkg, (inPlace.get(m.pkg) ?? false) || m.inPlace === true);
  }

  const swept: Swept = { removed: [], kept: [] };

  for (const [pkg, keepsBackups] of inPlace) {
    const dir = path.join(root, pkg, SANDBOX);

    if (keepsBackups) {
      removeRunnerSetupFiles(path.join(root, pkg));
    }

    if (!existsSync(dir)) {
      continue;
    }

    if (keepsBackups && readdirSync(dir).length > 0) {
      swept.kept.push(pkg);
    } else {
      rmSync(dir, { recursive: true, force: true });
      swept.removed.push(pkg);
    }
  }

  return swept;
}
