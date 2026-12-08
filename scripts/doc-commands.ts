/**
 * The `bun ...` commands a doc names, checked against the scripts they would run: the doc's own
 * workspace's or the root's (`bun <script>`, `bun run <script>`), a named workspace's
 * (`bun --filter <name> <script>`), a package bin (`bun tsc`) or a script file
 * (`bun scripts/x.ts`). Bare `bun test` and `bun build` run Bun's own runner and bundler, so
 * where a script of that name exists the doc almost surely meant `bun run`.
 */
import type { RepoView } from "./doc-references";

// Bun's own subcommands, which no script shadows.
const BUILTINS: ReadonlySet<string> = new Set([
  "add",
  "audit",
  "create",
  "exec",
  "i",
  "info",
  "init",
  "install",
  "link",
  "outdated",
  "patch",
  "pm",
  "publish",
  "remove",
  "repl",
  "rm",
  "unlink",
  "update",
  "upgrade",
  "why",
  "x",
]);

const OWN_TOOL: ReadonlyMap<string, string> = new Map([
  ["test", "test runner"],
  ["build", "bundler"],
]);

// The workspace a doc sits in: the nearest folder above it with scripts, else the root.
function workspaceOf(dir: string, repo: RepoView): string {
  for (
    let current = dir;
    current !== "";
    current = current.includes("/") ? current.slice(0, current.lastIndexOf("/")) : ""
  ) {
    if (repo.scripts(current) !== undefined) {
      return current;
    }
  }

  return ".";
}

function scriptProblem(
  command: string,
  script: string,
  workspace: string,
  repo: RepoView,
): string | undefined {
  const known = [...(repo.scripts(workspace) ?? []), ...(repo.scripts(".") ?? [])];

  return known.includes(script) || repo.bins.has(script)
    ? undefined
    : `\`${command}\`: no script \`${script}\` here or at the root`;
}

function filterProblem(
  command: string,
  words: ReadonlyArray<string>,
  repo: RepoView,
): string | undefined {
  const [name = "", script] = words;
  const workspace = repo.workspaceNamed(name);

  if (workspace === undefined) {
    return `\`${command}\`: no workspace \`${name}\``;
  }

  const target = script === "run" ? words[2] : script;

  if (target === undefined || target.startsWith("-") || BUILTINS.has(target)) {
    return undefined;
  }

  return (repo.scripts(workspace) ?? []).includes(target)
    ? undefined
    : `\`${command}\`: no script \`${target}\` in ${workspace}`;
}

// The problem with one `bun ...` command, if any.
export function commandProblem(command: string, dir: string, repo: RepoView): string | undefined {
  const words = command.trim().split(/\s+/).slice(1);
  const [first = "", ...rest] = words;
  const workspace = workspaceOf(dir, repo);

  if (first === "" || (first.startsWith("-") && first !== "--filter") || BUILTINS.has(first)) {
    return undefined;
  }

  if (first === "--filter") {
    return filterProblem(command, rest, repo);
  }

  if (first === "run") {
    const [script] = rest;

    return script === undefined || script.startsWith("-")
      ? undefined
      : scriptProblem(command, script, workspace, repo);
  }

  if (first.includes("/") || first.endsWith(".ts")) {
    const exists = repo.exists(first) || (dir !== "" && repo.exists(`${dir}/${first}`));

    return exists ? undefined : `\`${command}\`: \`${first}\` does not exist`;
  }

  const tool = OWN_TOOL.get(first);

  if (tool !== undefined) {
    const hasScript = [...(repo.scripts(workspace) ?? []), ...(repo.scripts(".") ?? [])].includes(
      first,
    );

    return hasScript && rest.length === 0
      ? `\`${command}\` runs Bun's own ${tool}, not the \`${first}\` script: write \`bun run ${first}\``
      : undefined;
  }

  return scriptProblem(command, first, workspace, repo);
}
