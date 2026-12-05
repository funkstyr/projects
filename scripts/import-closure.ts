// Whether a set of modules, given as globs, holds every module its modules
// import: the check behind the server-safe lists (server-safe-modules.ts).
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";

export type UncoveredImport = { module: string; importedBy: string };

const SOURCE = /\.tsx?$/;
const TEST = /\.(test|spec)\.tsx?$/;

// Value imports and re-exports with a relative specifier, static or dynamic.
// `import type` / `export type` are erased from the bundle, so they're skipped.
const RELATIVE_IMPORT =
  /(?:^\s*(?:import|export)(?!\s+type\b)[^;]*?from\s*|^\s*import\s*|\bimport\s*\(\s*)["'](\.{1,2}\/[^"']*)["']/gm;

function matching(root: string, globs: ReadonlyArray<string>): ReadonlySet<string> {
  return new Set(
    globs.flatMap((glob) =>
      [...new Bun.Glob(glob).scanSync({ cwd: root })].filter(
        (file) => SOURCE.test(file) && !TEST.test(file),
      ),
    ),
  );
}

function resolveImport(root: string, from: string, specifier: string): string | undefined {
  const base = join(dirname(from), specifier);

  return [`${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`]
    .map((candidate) => relative(root, join(root, candidate)))
    .find((candidate) => existsSync(join(root, candidate)));
}

function importsOf(root: string, file: string): ReadonlyArray<string> {
  const text = readFileSync(join(root, file), "utf8");

  return [...text.matchAll(RELATIVE_IMPORT)].flatMap((match) => {
    const resolved = resolveImport(root, file, match[1] ?? "");

    return resolved === undefined ? [] : [resolved];
  });
}

/**
 * Modules outside `globs` that a module inside imports, directly or through
 * another uncovered one, each with the first module found importing it.
 */
export function uncoveredImports(
  root: string,
  globs: ReadonlyArray<string>,
): ReadonlyArray<UncoveredImport> {
  const covered = matching(root, globs);

  const uncovered = new Map<string, string>();
  const queue = [...covered].toSorted();
  const seen = new Set(queue);

  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    for (const imported of importsOf(root, file)) {
      if (!covered.has(imported) && !uncovered.has(imported)) {
        uncovered.set(imported, file);
      }

      if (!seen.has(imported)) {
        seen.add(imported);
        queue.push(imported);
      }
    }
  }

  return [...uncovered]
    .map(([module, importedBy]) => ({ module, importedBy }))
    .toSorted((a, b) => a.module.localeCompare(b.module));
}
