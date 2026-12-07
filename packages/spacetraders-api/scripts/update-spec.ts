#!/usr/bin/env bun
/**
 * Refresh spec/spacetraders.json: download the official api-docs repo at a
 * pinned commit and bundle reference/SpaceTraders.json (which `$ref`s
 * ../models/*.json) into one self-contained file with redocly.
 * Bump API_DOCS_COMMIT to take a newer spec, then run `bun run generate`.
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const API_DOCS_COMMIT = "45fbb04130aca3fa0bd9a634ab77b35fa6c468ab";

const PKG = path.resolve(import.meta.dir, "..");
const OUT = path.join(PKG, "spec", "spacetraders.json");

const run = async (cmd: Array<string>, cwd: string): Promise<void> => {
  const proc = Bun.spawn(cmd, { cwd, stdout: "inherit", stderr: "inherit" });

  if ((await proc.exited) !== 0) {
    throw new Error(`${cmd.join(" ")} failed`);
  }
};

const dir = await mkdtemp(path.join(tmpdir(), "spacetraders-docs-"));

try {
  const res = await fetch(
    `https://codeload.github.com/SpaceTradersAPI/api-docs/tar.gz/${API_DOCS_COMMIT}`,
  );

  if (!res.ok) {
    throw new Error(`download failed: ${res.status}`);
  }

  const archive = path.join(dir, "docs.tar.gz");
  await Bun.write(archive, res);
  await run(["tar", "-xzf", archive, "-C", dir, "--strip-components=1"], dir);

  await run(
    [
      "bunx",
      "redocly",
      "bundle",
      path.join(dir, "reference", "SpaceTraders.json"),
      "-o",
      OUT,
      "--ext",
      "json",
    ],
    PKG,
  );

  if ((await Bun.file(OUT).text()).includes('"$ref": "../')) {
    throw new Error("bundled spec still has external $refs");
  }
} finally {
  await rm(dir, { recursive: true, force: true });
}
