import { describe, expect, test } from "bun:test";

import { referenceProblems } from "./doc-references";
import type { RepoView } from "./doc-references";

// A repo of a root workspace and one package, `@projects/game` in packages/game.
const FILES = new Set([
  "package.json",
  "scripts/check-pr-title.ts",
  "packages/game/package.json",
  "packages/game/src/engine.ts",
  "packages/game/scripts/build.ts",
]);

const SCRIPTS: ReadonlyMap<string, ReadonlyArray<string>> = new Map([
  [".", ["test", "build", "check", "issue:status"]],
  ["packages/game", ["test", "build", "dev"]],
]);

const repo: RepoView = {
  exists: (path) =>
    FILES.has(path) || [...FILES].some((file) => file.startsWith(`${path.replace(/\/$/, "")}/`)),
  ignored: (path) => path.endsWith(".env") || path.startsWith("packages/game/tmp/"),
  scripts: (workspace) => SCRIPTS.get(workspace),
  workspaceNamed: (name) => ({ "@projects/game": "packages/game", game: "packages/game" })[name],
  bins: new Set(["tsc", "oxlint"]),
};

const problems = (doc: string, markdown: string) => referenceProblems(doc, markdown, repo);

describe("referenceProblems: paths", () => {
  test("reports a backticked repo path that doesn't exist", () => {
    expect(problems("CLAUDE.md", "See `apps/static/src/components/rooms/guest-rooms.ts`.")).toEqual(
      ["CLAUDE.md: `apps/static/src/components/rooms/guest-rooms.ts` does not exist"],
    );
  });

  test("resolves a path from the doc's own folder too", () => {
    expect(
      problems("packages/game/CLAUDE.md", "Built by `scripts/build.ts` into `src/engine.ts`."),
    ).toEqual([]);
  });

  test("accepts existing files and folders, and paths git ignores", () => {
    const markdown =
      "`scripts/check-pr-title.ts`, `packages/game/src/`, `packages/game/.env`, `packages/game/tmp/e2e.db`";

    expect(problems("CLAUDE.md", markdown)).toEqual([]);
  });

  test("skips placeholders and globs", () => {
    const markdown =
      "`packages/<name>/CLAUDE.md`, `apps/*/CLAUDE.md`, `packages/game/src/{a,b}.ts`, `.claude/worktrees/issue-$N`";

    expect(problems("CLAUDE.md", markdown)).toEqual([]);
  });

  test("ignores words that aren't repo paths", () => {
    expect(
      problems("CLAUDE.md", "`@projects/game`, `src/x.ts`, `https://example.com/a/b`, `a/b`"),
    ).toEqual([]);
  });

  test("checks a package doc's folder-relative paths", () => {
    expect(problems("packages/game/CLAUDE.md", "`src/gone.ts` and `src/engine.ts`")).toEqual([
      "packages/game/CLAUDE.md: `src/gone.ts` does not exist",
    ]);
  });
});

describe("referenceProblems: bun commands", () => {
  test("accepts scripts of the doc's workspace or the root, and package bins", () => {
    const markdown =
      "`bun issue:status 1 ready`, `bun run check`, `bun dev`, `bun tsc --build`, `bun install`, `bunx oxlint`";

    expect(problems("packages/game/CLAUDE.md", markdown)).toEqual([]);
  });

  test("reports a script that no workspace in reach has", () => {
    expect(problems("CLAUDE.md", "Run `bun dev:everything` or `bun run types`.")).toEqual([
      "CLAUDE.md: `bun dev:everything`: no script `dev:everything` here or at the root",
      "CLAUDE.md: `bun run types`: no script `types` here or at the root",
    ]);
  });

  test("reports bare `bun test` / `bun build` where a script of that name exists", () => {
    expect(
      problems("CLAUDE.md", "`bun test`, `bun build`, `bun run test`, `bun test ./scripts`"),
    ).toEqual([
      "CLAUDE.md: `bun test` runs Bun's own test runner, not the `test` script: write `bun run test`",
      "CLAUDE.md: `bun build` runs Bun's own bundler, not the `build` script: write `bun run build`",
    ]);
  });

  test("checks --filter workspaces and their scripts", () => {
    const markdown =
      "`bun --filter @projects/game dev`, `bun --filter game nope`, `bun --filter gone dev`";

    expect(problems("CLAUDE.md", markdown)).toEqual([
      "CLAUDE.md: `bun --filter game nope`: no script `nope` in packages/game",
      "CLAUDE.md: `bun --filter gone dev`: no workspace `gone`",
    ]);
  });

  test("checks a script file it runs", () => {
    expect(
      problems("CLAUDE.md", "`bun scripts/check-pr-title.ts`, `bun scripts/gone.ts --x`"),
    ).toEqual(["CLAUDE.md: `bun scripts/gone.ts --x`: `scripts/gone.ts` does not exist"]);
  });

  test("reads commands in fenced code blocks too", () => {
    const markdown = ["```sh", "gh issue view 1", "bun nope 1", "```"].join("\n");

    expect(problems("CLAUDE.md", markdown)).toEqual([
      "CLAUDE.md: `bun nope 1`: no script `nope` here or at the root",
    ]);
  });
});

describe("referenceProblems: not references", () => {
  test("skips import specifiers and subpath exports", () => {
    expect(
      problems("packages/game/CLAUDE.md", "`./engine`, `../tsconfig.json`, `./styles.css`"),
    ).toEqual([]);
  });

  test("skips commands with placeholders", () => {
    const markdown = "`bun --filter <name> <script>`, `bun ...`, `bun <path>/x.ts`";

    expect(problems("CLAUDE.md", markdown)).toEqual([]);
  });

  test("lets `bun test` with arguments or flags mean Bun's runner", () => {
    expect(problems("CLAUDE.md", "`bun test --parallel`, `bun run --hot src/index.ts`")).toEqual(
      [],
    );
  });
});
