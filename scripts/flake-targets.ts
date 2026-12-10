// What the flake gate (scripts/flake-gate.ts) repeats: the e2e specs and
// unit-test files a branch changed, and how each is run.

import { z } from "zod";

export type Workspace = {
  /** Repo-relative, e.g. packages/royalty. */
  dir: string;
  /** Its `test` script runs vitest. */
  vitest: boolean;
};

export type UnitRun = {
  /** Repo-relative directory to run in. */
  cwd: string;
  command: Array<string>;
};

const manifest = z.object({ scripts: z.record(z.string(), z.string()).optional() });

/** A workspace from its directory and its package.json's text. */
export function parseWorkspace(dir: string, packageJson: string): Workspace {
  const test = manifest.parse(JSON.parse(packageJson)).scripts?.["test"] ?? "";

  return { dir, vitest: test.includes("vitest") };
}

const E2E_DIR = "apps/e2e/";
const SPEC = /\.spec\.ts$/;
const UNIT_TEST = /\.test\.tsx?$/;

/** The changed Playwright specs, relative to apps/e2e. The @pr-media captures run in no CI project. */
export function e2eSpecs(changed: ReadonlyArray<string>): Array<string> {
  return changed.flatMap((file) =>
    file.startsWith(E2E_DIR) && SPEC.test(file) && !file.startsWith(`${E2E_DIR}tests/pr-media/`)
      ? [file.slice(E2E_DIR.length)]
      : [],
  );
}

function workspaceOf(file: string, workspaces: ReadonlyArray<Workspace>): Workspace | undefined {
  return workspaces.find((workspace) => file.startsWith(`${workspace.dir}/`));
}

/**
 * One run per directory and runner for the changed unit-test files: vitest in
 * a workspace whose `test` script runs it, `bun test` for the rest (scripts/,
 * tools/, apps/e2e's own tests, apps/server's test-bun/).
 */
export function unitRuns(
  changed: ReadonlyArray<string>,
  workspaces: ReadonlyArray<Workspace>,
): Array<UnitRun> {
  const runs = new Map<string, { cwd: string; vitest: boolean; files: Array<string> }>();

  for (const file of changed.filter((path) => UNIT_TEST.test(path))) {
    const workspace = workspaceOf(file, workspaces);
    const cwd = workspace?.dir ?? ".";
    const relative = workspace === undefined ? file : file.slice(workspace.dir.length + 1);
    const vitest = workspace?.vitest === true && !relative.startsWith("test-bun/");
    const key = `${cwd} ${String(vitest)}`;
    const run = runs.get(key) ?? { cwd, vitest, files: [] };

    run.files.push(vitest ? relative : `./${relative}`);
    runs.set(key, run);
  }

  return [...runs.values()]
    .toSorted((a, b) => a.cwd.localeCompare(b.cwd))
    .map(({ cwd, vitest, files }) => ({
      cwd,
      command: vitest
        ? ["bunx", "vitest", "run", "--retry=0", ...files]
        : // Each file in its own module registry, as `bun test --parallel` (apps/server's
          // `test:bun`) gives it: test-bun files import the server with their own env.
          ["bun", "test", "--isolate", ...files],
    }));
}

export type ListSuite = {
  suites?: Array<ListSuite> | undefined;
  specs?: Array<{ tests: Array<{ projectName: string }> }> | undefined;
};

const listSuite: z.ZodType<ListSuite> = z.lazy(() =>
  z.object({
    suites: z.array(listSuite).optional(),
    specs: z.array(z.object({ tests: z.array(z.object({ projectName: z.string() })) })).optional(),
  }),
);

/** The report `playwright test --list --reporter=json` prints. */
export function parseList(json: string): ListSuite {
  return listSuite.parse(JSON.parse(json));
}

function projectsIn(node: ListSuite): Array<string> {
  return [
    ...(node.specs ?? []).flatMap((spec) => spec.tests.map((test) => test.projectName)),
    ...(node.suites ?? []).flatMap((child) => projectsIn(child)),
  ];
}

/** Each project the list gave a test, sorted. */
export function listedProjects(list: ListSuite): Array<string> {
  return [...new Set(projectsIn(list))].toSorted((a, b) => a.localeCompare(b));
}
