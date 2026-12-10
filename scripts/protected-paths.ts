/**
 * Files no hand edit may change: secrets, the lockfile, generated drizzle migrations, and an
 * agent's own permissions and hooks (with this guard itself). Shared by the protected-files
 * hook for Edit/Write paths and for the files a shell command writes.
 */

const TEMPLATES: ReadonlySet<string> = new Set([".env.example", ".env.sample", ".env.template"]);

const MIGRATION = /(?:^|\/)migrations\/(?:[^/]+\.sql|meta\/.+)$/;

// Claude Code's settings (permissions, hooks), shared or personal, and the hook scripts.
const AGENT_CONFIG = /(?:^|\/)\.claude\/(?:settings(?:\.[^/]+)?\.json|hooks\/.+)$/;

// What the guard hook runs: editing one would switch the guard off.
const GUARD = /(?:^|\/)scripts\/(?:guard-protected-files|protected-paths|shell-writes)\.ts$/;

// Why `path` is protected, or undefined when it may be written.
export function protectedReason(path: string): string | undefined {
  const name = path.slice(path.lastIndexOf("/") + 1);

  if (TEMPLATES.has(name)) {
    return undefined;
  }

  if (name === ".env" || name.startsWith(".env.")) {
    return "It holds secrets; ask the user to change it.";
  }

  if (name === "bun.lock") {
    return "Run `bun install` to regenerate it instead.";
  }

  if (MIGRATION.test(path)) {
    return "Edit the drizzle schema and run `bun db:generate` instead.";
  }

  if (AGENT_CONFIG.test(path) || GUARD.test(path)) {
    return "It sets what an agent may do; ask the user to change it.";
  }

  return undefined;
}
