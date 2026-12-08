#!/usr/bin/env bun
/**
 * PostToolUse hook on Edit / Write / MultiEdit (through `.claude/hooks/check-edited-file.sh`):
 * lint, format-check and typecheck the file just edited, so a mistake shows in the same tool
 * result instead of at the end of the turn. oxlint and `oxfmt --check` run on the file; tsc
 * on the nearest tsconfig.json above it (its package's src/ or app). All three run at once.
 * Exit 2 shows their errors to Claude; files that aren't code, or are generated, run nothing.
 */
import { existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

const CODE = /\.(?:[cm]?[jt]sx?)$/;

// Generated or built: fixed by regenerating, never by hand.
const GENERATED = [
  /\.gen\.ts$/,
  /\/src\/gen\//,
  /worker-configuration\.d\.ts$/,
  /\/migrations\//,
  /(?:^|\/)(?:dist|node_modules|\.turbo)\//,
];

// `tsconfig` is null outside a workspace: the gate typechecks per workspace (`turbo
// check-types`), and the root tsconfig.json is a base, not a project.
export type EditTarget = { file: string; tsconfig: string | null };

const WORKSPACE = /^(?:apps|packages)\/[^/]+$/;

/** What to check for an edited file (paths relative to `root`), or null to run nothing. */
export function editTarget(
  absolute: string,
  root: string,
  exists: (file: string) => boolean,
): EditTarget | null {
  const file = path.relative(root, absolute);

  if (file.startsWith("..") || path.isAbsolute(file) || !CODE.test(file)) {
    return null;
  }

  if (GENERATED.some((pattern) => pattern.test(`/${file}`))) {
    return null;
  }

  // The nearest tsconfig.json from the file's folder up to its workspace's.
  const segments = path.dirname(file).split("/");

  if (!WORKSPACE.test(segments.slice(0, 2).join("/"))) {
    return { file, tsconfig: null };
  }

  const tsconfig = segments
    .map((_, i) => path.join(...segments.slice(0, segments.length - i), "tsconfig.json"))
    .slice(0, segments.length - 1)
    .find((candidate) => exists(path.join(root, candidate)));

  return { file, tsconfig: tsconfig ?? null };
}

const inputSchema = z.object({
  cwd: z.string().optional(),
  tool_input: z.object({ file_path: z.string().optional() }).optional(),
});

type Check = { name: string; command: Array<string> };

async function run(root: string, { name, command }: Check): Promise<string | null> {
  const proc = Bun.spawn(command, { cwd: root, stdout: "pipe", stderr: "pipe" });

  const [out, err, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);

  return code === 0 ? null : `── ${name} ──\n${`${out}${err}`.trim()}`;
}

function repoRoot(dir: string): string | null {
  const proc = Bun.spawnSync(["git", "-C", dir, "rev-parse", "--show-toplevel"]);

  return proc.exitCode === 0 ? proc.stdout.toString().trim() : null;
}

const main = async (): Promise<void> => {
  const parsed = inputSchema.safeParse(await Bun.stdin.json());
  const filePath = parsed.success ? parsed.data.tool_input?.file_path : undefined;

  if (filePath === undefined || !existsSync(filePath)) {
    return;
  }

  const root = repoRoot(path.dirname(filePath));
  const target = root === null ? null : editTarget(filePath, root, existsSync);

  if (root === null || target === null) {
    return;
  }

  const bin = (tool: string): string => path.join(root, "node_modules/.bin", tool);

  const checks: Array<Check> = [
    {
      name: `oxlint ${target.file}`,
      command: [bin("oxlint"), "--report-unused-disable-directives-severity=error", target.file],
    },
    { name: `oxfmt --check ${target.file}`, command: [bin("oxfmt"), "--check", target.file] },
  ];

  if (target.tsconfig !== null) {
    checks.push({
      name: `tsc -p ${target.tsconfig}`,
      command: [bin("tsc"), "--noEmit", "-p", target.tsconfig],
    });
  }

  const failures = (await Promise.all(checks.map((check) => run(root, check)))).filter(
    (failure) => failure !== null,
  );

  if (failures.length > 0) {
    console.error(`Checks failed on the file just edited:\n\n${failures.join("\n\n")}`);
    process.exit(2);
  }
};

if (import.meta.main) {
  await main();
}
