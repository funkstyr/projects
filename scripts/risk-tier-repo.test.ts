// The risk tier against this repo: every script the gate runs rates high, and the
// automerge doc lists the same high-risk paths as scripts/risk-tier.ts.
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { gateClosure, gateRoots } from "./gate-closure";
import { GATE_CONFIG, GATE_SCRIPTS, HIGH_RISK_PATHS, riskTier } from "./risk-tier";

const ROOT = path.resolve(import.meta.dir, "..");
const DOC = "docs/agents/automerge.md";
const BEGIN = "<!-- risk-tier:begin";
const END = "<!-- risk-tier:end -->";

const read = (file: string): string | undefined => {
  const full = path.join(ROOT, file);

  return existsSync(full) ? readFileSync(full, "utf8") : undefined;
};

const code = (pattern: string): string => `\`${pattern}\``;

/** The doc's generated list, from the script's own constants. */
function riskDocBlock(): string {
  const config = GATE_CONFIG.filter((pattern) => !GATE_SCRIPTS.includes(pattern));

  return [
    `- **the gates themselves, and the instructions and policy agents are judged by**: every script the quality gate runs (\`GATE_SCRIPTS\`), ${config.map(code).join(", ")}`,
    ...HIGH_RISK_PATHS.map(
      ({ area, patterns }) => `- **${area}**: ${patterns.map(code).join(", ")}`,
    ),
  ].join("\n");
}

describe("the risk tier against this repo", () => {
  test("rates every script the quality gate runs as gate config", () => {
    const closure = gateClosure(gateRoots(read), read);

    const missing = closure.filter(
      (file) => !riskTier([{ file, lines: 1 }]).reason.startsWith("gate config:"),
    );

    expect(closure.length).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });

  test("lists the same high-risk paths in the automerge doc", () => {
    const doc = read(DOC) ?? "";
    const start = doc.indexOf("\n", doc.indexOf(BEGIN)) + 1;
    const block = doc.slice(start, doc.indexOf(END)).trim();

    // On a failure, paste the expected block between the markers in docs/agents/automerge.md.
    expect(block).toBe(riskDocBlock());
  });
});
