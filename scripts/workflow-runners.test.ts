import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const WORKFLOWS = path.join(import.meta.dir, "../.github/workflows");

// The image a job runs on, pinned: `ubuntu-latest` moves to a new Ubuntu on GitHub's
// schedule, changing compilers, locales and tools under the gate without a commit here.
// Move every job to the next image in one PR, on purpose.
const RUNNER = "ubuntu-24.04";

// Vendor files we don't edit (their header says so), each with why.
const VENDORED = {
  "pullfrog.yml": "Pullfrog's generated workflow: `DO NOT EDIT EXCEPT WHERE INDICATED`",
} as const satisfies Record<string, string>;

const runners = (): Array<string> =>
  readdirSync(WORKFLOWS)
    .filter((file) => /\.ya?ml$/.test(file) && !Object.hasOwn(VENDORED, file))
    .flatMap((file) =>
      [...readFileSync(path.join(WORKFLOWS, file), "utf8").matchAll(/^\s*runs-on:\s*(.+)$/gm)].map(
        (match) => `${file}: ${match[1]?.trim()}`,
      ),
    );

describe("workflow runners", () => {
  test(`every job runs on ${RUNNER}`, () => {
    const all = runners();

    expect(all.length).toBeGreaterThan(0);
    expect(all.filter((line) => !line.endsWith(`: ${RUNNER}`))).toEqual([]);
  });
});
