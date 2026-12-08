/**
 * Check the repo paths and `bun` commands an agent-facing doc names (CLAUDE.md files, skills,
 * agent docs, ADRs) against the repo, so no instruction sends an agent to a file that moved or
 * a script that is gone. Run by `bun check:claude-md` beside the layout listings.
 */
import { commandProblem } from "./doc-commands";

// What the check needs to know about the repo, relative to its root.
export type RepoView = {
  exists: (path: string) => boolean;
  ignored: (path: string) => boolean;
  scripts: (workspace: string) => ReadonlyArray<string> | undefined;
  workspaceNamed: (name: string) => string | undefined;
  bins: ReadonlySet<string>;
};

const ROOTS = ["apps", "packages", "scripts", "docs", ".claude", ".github", "infra", "tools"];

const REPO_PATH = new RegExp(
  `^(?:${ROOTS.map((root) => root.replace(".", String.raw`\.`)).join("|")})/[\\w./@-]+$`,
);

// Placeholders and globs name no single file.
const PLACEHOLDER = /[<>*{}$]|\.\.\./;

const FENCE = /^```[^\n]*\n([\s\S]*?)^```/gm;

// Inline code spans outside fenced blocks, then each line of the fenced blocks: what a doc
// shows as code, in order.
function codeSpans(markdown: string): Array<string> {
  const prose = markdown.replaceAll(FENCE, "");
  const inline = [...prose.matchAll(/`([^`\n]+)`/g)].map((match) => match[1] ?? "");

  const fenced = [...markdown.matchAll(FENCE)].flatMap((match) =>
    (match[1] ?? "").split("\n").map((line) => line.trim()),
  );

  return [...inline, ...fenced];
}

// The problem with one code span: a path that doesn't resolve, or a `bun` command that doesn't.
function spanProblem(span: string, dir: string, repo: RepoView): string | undefined {
  if (/^bun\s/.test(span)) {
    return PLACEHOLDER.test(span) ? undefined : commandProblem(span, dir, repo);
  }

  const path = span.replace(/[.,:;]$/, "");

  return asPath(path, dir, repo) && !resolves(path, dir, repo)
    ? `\`${path}\` does not exist`
    : undefined;
}

const docDir = (doc: string): string =>
  doc.includes("/") ? doc.slice(0, doc.lastIndexOf("/")) : "";

// A span this doc means as a path: under a top-level folder, or (in a doc below the root) under
// a folder next to it, like a package CLAUDE.md's `src/...`.
function asPath(span: string, dir: string, repo: RepoView): boolean {
  if (
    PLACEHOLDER.test(span) ||
    span.includes(" ") ||
    span.startsWith("./") ||
    span.startsWith("../")
  ) {
    return false;
  }

  if (REPO_PATH.test(span)) {
    return true;
  }

  const first = span.split("/")[0] ?? "";

  return (
    dir !== "" && span.includes("/") && /^[\w.-]+$/.test(first) && repo.exists(`${dir}/${first}`)
  );
}

function resolves(span: string, dir: string, repo: RepoView): boolean {
  const candidates = dir === "" ? [span] : [span, `${dir}/${span}`];

  return candidates.some((path) => repo.exists(path) || repo.ignored(path));
}

export function referenceProblems(doc: string, markdown: string, repo: RepoView): Array<string> {
  const dir = docDir(doc);

  return codeSpans(markdown).flatMap((span) => {
    const problem = spanProblem(span, dir, repo);

    return problem === undefined ? [] : [`${doc}: ${problem}`];
  });
}
