import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PLUGIN = join(import.meta.dir, "../index.ts");

// The repo's pinned oxlint, not whatever `bunx` would fetch.
const OXLINT = join(import.meta.dir, "../../../../node_modules/.bin/oxlint");

const FILE = "a.test.ts";

type Run = { readonly out: string; readonly text: string };

// The repo's pinned oxlint over `source`, with `local/<rule>` the only rule on.
function lint(rule: string, source: ReadonlyArray<string>, flags: ReadonlyArray<string>): Run {
  const dir = mkdtempSync(join(tmpdir(), `${rule}-`));

  try {
    const config = {
      jsPlugins: [{ name: "local", specifier: PLUGIN }],
      categories: { correctness: "off" },
      rules: { [`local/${rule}`]: "error" },
    };

    writeFileSync(join(dir, ".oxlintrc.json"), JSON.stringify(config));
    writeFileSync(join(dir, FILE), [...source, ""].join("\n"));

    const proc = Bun.spawnSync([OXLINT, "-c", ".oxlintrc.json", ...flags, FILE], { cwd: dir });

    return { out: proc.stdout.toString(), text: readFileSync(join(dir, FILE), "utf8") };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The lines of `source` (1-based) that `local/<rule>` reports.
export function reportedLines(rule: string, source: ReadonlyArray<string>): Array<number> {
  const { out } = lint(rule, source, []);

  return [...out.matchAll(/a\.test\.ts:(\d+):/g)].map((match) => Number(match[1]));
}

// `source` after `oxlint --fix` with `local/<rule>` alone.
export function fixed(rule: string, source: ReadonlyArray<string>): string {
  return lint(rule, source, ["--fix"]).text;
}
