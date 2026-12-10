// Counts the repo's disable directives per rule with oxlint itself:
// `local/disable-directive-inventory`, off in the repo's config, turned on alone over the files
// `bun lint` reads, so only real comments count, never directive text a test holds in a string.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

import config from "../oxlint.config.ts";
import { countSuppressions } from "./suppression-budget";
import type { Budget } from "./suppression-budget";

const ROOT = join(import.meta.dir, "..");

// The repo's pinned oxlint.
const OXLINT = join(ROOT, "node_modules/.bin/oxlint");

const outputSchema = z.object({
  diagnostics: z.array(z.object({ message: z.string(), filename: z.string() })),
});

export type Directive = { readonly file: string; readonly message: string };

/** Every disable directive in the files `bun lint` reads, with its file. */
export function directives(): Array<Directive> {
  const dir = mkdtempSync(join(tmpdir(), "suppression-budget-"));

  try {
    const rc = join(dir, ".oxlintrc.json");

    // No ignorePatterns here: oxlint resolves a config's patterns against the config's own
    // folder, so they'd miss. On the command line they resolve against the repo root.
    writeFileSync(
      rc,
      JSON.stringify({
        jsPlugins: [{ name: "local", specifier: join(ROOT, "tools/oxlint/local/index.ts") }],
        categories: { correctness: "off" },
        rules: { "local/disable-directive-inventory": "warn" },
      }),
    );

    const ignores = (config.ignorePatterns ?? []).map((pattern) => `--ignore-pattern=${pattern}`);

    const run = Bun.spawnSync([OXLINT, "-c", rc, "--format=json", ...ignores], {
      cwd: ROOT,
      stderr: "pipe",
    });

    const output = outputSchema.parse(JSON.parse(run.stdout.toString()));

    return output.diagnostics.map((d) => ({ file: d.filename, message: d.message }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Per rule, the disable directives in the files `bun lint` reads. */
export function inventory(): Budget {
  return countSuppressions(directives().map((d) => d.message));
}
