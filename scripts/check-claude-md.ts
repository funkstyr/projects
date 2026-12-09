#!/usr/bin/env bun
/**
 * Check the layout listings (fenced ├── / └── trees) in every workspace's
 * LAYOUT.md against the files: each listed file or folder must exist, and
 * every file directly in a folder whose contents a listing enumerates must
 * be listed (tests and dotfiles excepted). A workspace's CLAUDE.md links its
 * LAYOUT.md and holds no listing itself.
 *
 * Files are what git sees (tracked plus untracked, not ignored), so build
 * output never counts.
 *
 * Then every agent-facing doc (CLAUDE.md files, AGENTS.md, CONTRIBUTING.md,
 * docs/agents, the ADRs and the repo's own skills) has each repo path and
 * `bun` command it names checked (doc-references.ts), less REFERENCE_ALLOWLIST.
 *
 * Run by `bun check` and CI via `bun check:claude-md`; exits 1 on any problem.
 */
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

import { checkListings, layoutLinkProblems } from "./claude-md-listings";
import { referenceProblems } from "./doc-references";
import type { RepoView } from "./doc-references";

const ROOT = path.resolve(import.meta.dir, "..");

const gitFiles = async (dir: string): Promise<Array<string>> => {
  const proc = Bun.spawn(["git", "ls-files", "-co", "--exclude-standard", "--", "."], {
    cwd: dir,
    stdout: "pipe",
  });

  const out = await new Response(proc.stdout).text();

  if ((await proc.exited) !== 0) {
    throw new Error(`git ls-files failed in ${dir}`);
  }

  return out.split("\n").filter((file) => file !== "");
};

const checkWorkspace = async (claudeMd: string): Promise<Array<string>> => {
  const dir = path.join(ROOT, path.dirname(claudeMd));
  const layoutMd = path.join(path.dirname(claudeMd), "LAYOUT.md");
  const hasLayout = existsSync(path.join(ROOT, layoutMd));

  const [markdown, layout, files] = await Promise.all([
    Bun.file(path.join(ROOT, claudeMd)).text(),
    hasLayout ? Bun.file(path.join(ROOT, layoutMd)).text() : Promise.resolve(""),
    gitFiles(dir),
  ]);

  return [
    ...layoutLinkProblems(claudeMd, markdown, hasLayout),
    ...checkListings(layoutMd, layout, files),
  ];
};

const DOCS = [
  "CLAUDE.md",
  "AGENTS.md",
  "CONTRIBUTING.md",
  "{apps,packages,infra}/*/{CLAUDE,LAYOUT}.md",
  "docs/agents/*.md",
  "docs/adr/*.md",
  ".claude/skills/*/**/*.md",
];

// References a doc may make that this repo can't resolve, each with why. `doc` is a path or a
// folder prefix; `reference` the start of the flagged path or command. An entry nothing matches
// fails the check, so the list can't go stale.
const REFERENCE_ALLOWLIST: ReadonlyArray<{ doc: string; reference: string; reason: string }> = [
  {
    doc: ".claude/skills/house-style/references/typescript-config.md",
    reference: "bun test",
    reason: "warns that `bun test` skips the vitest setup",
  },
  {
    doc: ".claude/skills/improve-codebase-architecture/SKILL.md",
    reference: "docs/architecture-reviews/",
    reason: "created only when the user asks to keep a review in the repo",
  },
  {
    doc: ".claude/skills/ui-sdk/",
    reference: "docs/",
    reason: "ui-sdk's own documentation, not this repo's docs/",
  },
  {
    doc: "docs/adr/0008-idle-rpg-local-first-save.md",
    reference: "packages/workout-timer/prototype-tanstack-db/",
    reason: "the prototype the decision rested on, since deleted",
  },
  {
    doc: "packages/config/CLAUDE.md",
    reference: "packages/config/src",
    reason: "names the wrong path a plain ./src in a preset would resolve to",
  },
  {
    doc: "packages/core-ui/CLAUDE.md",
    reference: "src/styles/global.css",
    reason: "a file in the funkstyr/funkstyr.github.io repo",
  },
];

const packageSchema = z.object({
  name: z.string().optional(),
  scripts: z.record(z.string(), z.string()).optional(),
});

type PackageJson = z.infer<typeof packageSchema>;

// A workspace's package.json, or undefined for a folder that isn't one.
const readPackage = (dir: string): PackageJson | undefined => {
  const file = path.join(ROOT, dir, "package.json");

  return existsSync(file) ? packageSchema.parse(JSON.parse(readFileSync(file, "utf8"))) : undefined;
};

const packageScripts = (dir: string): ReadonlyArray<string> | undefined => {
  const json = readPackage(dir);

  return json === undefined ? undefined : Object.keys(json.scripts ?? {});
};

// Workspace folders by package name and by folder name.
const workspaceNames = (): Map<string, string> =>
  new Map(
    ["apps", "packages"].flatMap((group) =>
      readdirSync(path.join(ROOT, group)).flatMap((folder): Array<[string, string]> => {
        const dir = `${group}/${folder}`;
        const json = readPackage(dir);

        if (json === undefined) {
          return [];
        }

        return json.name === undefined
          ? [[folder, dir]]
          : [
              [folder, dir],
              [json.name, dir],
            ];
      }),
    ),
  );

const repoView = (): RepoView => {
  const names = workspaceNames();
  const binDir = path.join(ROOT, "node_modules/.bin");

  return {
    exists: (file) => existsSync(path.join(ROOT, file)),
    ignored: (file) =>
      Bun.spawnSync(["git", "check-ignore", "-q", "--no-index", file], { cwd: ROOT }).exitCode ===
      0,
    scripts: (dir) => packageScripts(dir === "." ? "" : dir),
    workspaceNamed: (name) => names.get(name),
    bins: new Set(existsSync(binDir) ? readdirSync(binDir) : []),
  };
};

// Skills installed by the skills CLI are symlinks to upstream copies: not this repo's to fix.
const isLinkedSkill = (doc: string): boolean => {
  const match = /^\.claude\/skills\/([^/]+)\//.exec(doc);

  return (
    match !== null && lstatSync(path.join(ROOT, ".claude/skills", match[1] ?? "")).isSymbolicLink()
  );
};

const allowedBy = (problem: string) =>
  REFERENCE_ALLOWLIST.find(
    ({ doc, reference }) => problem.startsWith(doc) && problem.includes(`: \`${reference}`),
  );

const referenceCheck = async (): Promise<Array<string>> => {
  const repo = repoView();

  const scanned = await Promise.all(
    DOCS.map(async (pattern) =>
      Array.fromAsync(new Bun.Glob(pattern).scan({ cwd: ROOT, followSymlinks: false })),
    ),
  );

  const docs = new Set(scanned.flat().filter((doc) => !isLinkedSkill(doc)));

  const problems = await Promise.all(
    [...docs]
      .toSorted()
      .map(async (doc) =>
        referenceProblems(doc, await Bun.file(path.join(ROOT, doc)).text(), repo),
      ),
  );

  const found = problems.flat();
  const used = new Set(found.map(allowedBy));

  const unused = REFERENCE_ALLOWLIST.flatMap((entry) =>
    used.has(entry)
      ? []
      : [`REFERENCE_ALLOWLIST: ${entry.doc} → ${entry.reference} matches nothing; remove it`],
  );

  return [...found.filter((problem) => allowedBy(problem) === undefined), ...unused];
};

const main = async (): Promise<void> => {
  const claudeMds = await Array.fromAsync(
    new Bun.Glob("{apps,packages}/*/CLAUDE.md").scan({ cwd: ROOT }),
  );

  const problems = [
    ...(await Promise.all(claudeMds.toSorted().map(checkWorkspace))).flat(),
    ...(await referenceCheck()),
  ];

  if (problems.length > 0) {
    console.error(problems.join("\n"));
    process.exit(1);
  }

  console.log(
    `layout listings match the files in ${claudeMds.length} workspaces' LAYOUT.md; every doc reference resolves`,
  );
};

if (import.meta.main) {
  await main();
}
