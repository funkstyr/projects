/**
 * Files no hand edit may change: secrets, the lockfile and generated drizzle migrations. Shared
 * by the protected-files hook for Edit/Write paths and for the files a shell command writes.
 */

const TEMPLATES: ReadonlySet<string> = new Set([".env.example", ".env.sample", ".env.template"]);

const MIGRATION = /(?:^|\/)migrations\/(?:[^/]+\.sql|meta\/.+)$/;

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

  return undefined;
}
