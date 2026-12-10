#!/usr/bin/env bun
/**
 * Which mutation modules a pull request touched (their code or the tests written for them,
 * `scripts/mutation-modules.ts`), for mutation.yml's PR run:
 *
 *   bun scripts/mutation-plan.ts origin/main   # prints `modules=<name,name>`; empty if none
 *
 * With `GITHUB_OUTPUT` set it appends the same line there, so the mutation job can skip when
 * the PR touched no module and otherwise run `bun scripts/mutation.ts --only <modules>`.
 * No package imports: it runs before `bun install`'s packages are built.
 */
import { appendFileSync } from "node:fs";

import { changedFiles } from "./changed-files";
import { MUTATION_MODULES } from "./mutation-modules";
import { touchedModules } from "./mutation-ratchet";

/** The touched modules' names, comma-separated (`--only`'s form); empty when none. */
export function mutationPlan(changed: ReadonlyArray<string>): string {
  return touchedModules(MUTATION_MODULES, changed)
    .map((m) => m.name)
    .join(",");
}

if (import.meta.main) {
  const base = Bun.argv[2] ?? "origin/main";
  const line = `modules=${mutationPlan(changedFiles(base))}`;
  const output = process.env["GITHUB_OUTPUT"];

  console.log(line);

  if (output !== undefined && output !== "") {
    appendFileSync(output, `${line}\n`);
  }
}
