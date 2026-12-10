// Every repo file the quality gate runs: the scripts behind each gate-manifest
// step, the ones the hooks, lefthook and the gate workflows call, and every
// local module those import. scripts/risk-tier.test.ts holds GATE_CONFIG to
// this list, so a new gate script is high risk from the day it lands.
import { posix } from "node:path";
import { z } from "zod";

import { GATE } from "./gate-manifest";

/** Reads a repo-relative file, or returns undefined when it doesn't exist. */
export type ReadFile = (path: string) => string | undefined;

/** Files whose text names gate scripts directly, besides the root package scripts. */
const GATE_CALLERS: ReadonlyArray<string> = [
  "lefthook.yml",
  ".claude/hooks/check-edited-file.sh",
  ".claude/hooks/guard-protected-files.sh",
  ".claude/hooks/stop-fix-and-check.sh",
  ".github/workflows/ci.yml",
  ".github/workflows/risk.yml",
  ".github/workflows/ai-review.yml",
  ".github/workflows/mutation.yml",
];

// A script path inside a command line: `scripts/x.ts`, `$ROOT/scripts/x.ts`, `apps/a/scripts/x.ts`.
const SCRIPT_PATH = /(?:^|[\s"'=(/])((?:apps\/[\w-]+\/)?scripts\/[\w./-]*\w\.(?:ts|sh))/g;

// A relative module specifier in an import or export (`from "./x"`, `import "../y"`).
const RELATIVE_IMPORT = /(?:from|import)\s*["'](\.{1,2}\/[^"']+)["']/g;

const packageSchema = z.object({ scripts: z.record(z.string(), z.string()).optional() });

/** The script paths a command line or file names, tests aside (a comment may name one). */
export function scriptPaths(text: string): Array<string> {
  return [...text.matchAll(SCRIPT_PATH)].flatMap((match) =>
    match[1] === undefined || match[1].endsWith(".test.ts") ? [] : [match[1]],
  );
}

/**
 * The gate's entry scripts: each manifest step's package script (or the script path a CI-only
 * step names directly, `scripts/check-pr-title.ts`), and every caller's.
 */
export function gateRoots(read: ReadFile): Array<string> {
  const pkg = read("package.json");
  const { scripts = {} } = pkg === undefined ? {} : packageSchema.parse(JSON.parse(pkg));

  const fromSteps = GATE.flatMap((step) =>
    scriptPaths(scripts[step.command.at(-1) ?? ""] ?? "").concat(
      scriptPaths(step.command.join(" ")),
    ),
  );

  const fromCallers = GATE_CALLERS.flatMap((caller) => scriptPaths(read(caller) ?? ""));

  return [...new Set([...fromSteps, ...fromCallers])].toSorted();
}

function resolveImport(from: string, specifier: string, read: ReadFile): string | undefined {
  const base = posix.normalize(posix.join(posix.dirname(from), specifier));

  const candidates = /\.(?:[cm]?[jt]s|json)$/.test(base)
    ? [base]
    : [`${base}.ts`, `${base}/index.ts`];

  return candidates.find((candidate) => read(candidate) !== undefined);
}

/** The roots and every repo module they import, transitively, sorted. */
export function gateClosure(roots: ReadonlyArray<string>, read: ReadFile): Array<string> {
  const seen = new Set<string>();
  const queue = [...roots];

  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (seen.has(file)) {
      continue;
    }

    seen.add(file);

    const text = read(file);

    if (text === undefined || !file.endsWith(".ts")) {
      continue;
    }

    for (const [, specifier = ""] of text.matchAll(RELATIVE_IMPORT)) {
      const target = resolveImport(file, specifier, read);

      if (target !== undefined) {
        queue.push(target);
      }
    }
  }

  return [...seen].toSorted();
}
