// Measures files' sizes and complexities with oxlint's own `max-lines` and
// `complexity` rules at the repo's limits, on given contents rather than the
// working tree, so a merge base's version measures the same way as HEAD's.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { z } from "zod";

import config from "../oxlint.config.ts";
import { RATCHET_RULES, measureOf } from "./lint-ratchet";
import type { Measure } from "./lint-ratchet";

// The repo's pinned oxlint.
const OXLINT = join(import.meta.dir, "../node_modules/.bin/oxlint");

export type Source = { readonly file: string; readonly text: string };

const outputSchema = z.object({
  diagnostics: z.array(
    z.object({ code: z.string().optional(), message: z.string(), filename: z.string() }),
  ),
});

// Every `max-lines` / `complexity` measure over the repo's limits in `sources`.
export function measureSources(sources: ReadonlyArray<Source>): Array<Measure> {
  if (sources.length === 0) {
    return [];
  }

  const dir = mkdtempSync(join(tmpdir(), "lint-measure-"));

  try {
    const rules = Object.fromEntries(RATCHET_RULES.map((rule) => [rule, config.rules?.[rule]]));

    writeFileSync(
      join(dir, ".oxlintrc.json"),
      JSON.stringify({ categories: { correctness: "off" }, rules }),
    );

    for (const { file, text } of sources) {
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      writeFileSync(join(dir, file), text);
    }

    const run = Bun.spawnSync(
      [OXLINT, "-c", ".oxlintrc.json", "--format=json", ...sources.map((s) => s.file)],
      { cwd: dir },
    );

    const output = outputSchema.parse(JSON.parse(run.stdout.toString()));

    return output.diagnostics.flatMap((d) => measureOf(d.filename, d.code ?? "", d.message) ?? []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
