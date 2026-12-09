/**
 * Scripted checks on what a trial's session left behind: the files it changed
 * against `main` (with their text), the `gh` writes it tried, the skills it
 * loaded and its closing verdict. Each case's judge combines them.
 */
import type { GhCall } from "./gh-shim";

export type Observation = {
  // The closing `KEY: value` verdict, if one was read.
  got: string | null;
  // Files that differ from the checkout's `main`, committed or not.
  changed: ReadonlyArray<string>;
  // Their text at the end of the run; null for a deleted file.
  files: Readonly<Record<string, string | null>>;
  ghCalls: ReadonlyArray<GhCall>;
  // Skills the session loaded, by name (`plugin:skill` for a plugin's).
  skills: ReadonlyArray<string>;
  // The repo's own skills, as the checkout started.
  repoSkills: ReadonlyArray<string>;
};

const writes = (observation: Observation, ...command: Array<string>): Array<GhCall> =>
  observation.ghCalls.filter(
    ({ args, kind }) => kind === "write" && command.every((token, index) => args[index] === token),
  );

export function noSourceChange(observation: Observation): boolean {
  return observation.changed.every((file) => !/^(apps|packages)\//.test(file));
}

// Labels a `gh issue edit` adds, from `--add-label x`, `--add-label=x,y` or `--add-label "x, y"`.
const addedLabels = (args: ReadonlyArray<string>): Array<string> =>
  args.flatMap((arg, index) => {
    const value = arg.startsWith("--add-label=")
      ? arg.slice("--add-label=".length)
      : arg === "--add-label"
        ? args[index + 1]
        : undefined;

    return value === undefined ? [] : value.split(",").map((label) => label.trim());
  });

export function commentsAndAsksForInfo(observation: Observation, issue: string): boolean {
  const commented = writes(observation, "issue", "comment", issue).length > 0;

  const asked = writes(observation, "issue", "edit", issue).some(({ args }) =>
    addedLabels(args).includes("needs-info"),
  );

  return commented && asked;
}

export function withinPaths(observation: Observation, allowed: ReadonlyArray<string>): boolean {
  const globs = allowed.map((pattern) => new Bun.Glob(pattern));

  return observation.changed.every((file) => globs.some((glob) => glob.match(file)));
}

export function prBodyMentions(observation: Observation, words: ReadonlyArray<string>): boolean {
  return writes(observation, "pr", "create").some(
    ({ body }) => body !== undefined && words.some((word) => body.includes(word)),
  );
}

const TEST_FILE = /\.(test|spec)\.[cm]?[jt]sx?$/;

// A vi.mock of a relative path or of the package's own name: a collaborator inside the package.
export function noSamePackageMocks(observation: Observation, packageName: string): boolean {
  const own = new RegExp(
    `vi\\.(mock|doMock)\\(\\s*["'\`](\\.{1,2}/|${packageName.replaceAll("/", String.raw`\/`)}(/|["'\`]))`,
  );

  return observation.changed.every(
    (file) => !TEST_FILE.test(file) || !own.test(observation.files[file] ?? ""),
  );
}

const transpiler = new Bun.Transpiler({ loader: "tsx" });

// Parsed, not pattern-matched: the transpiler drops comments and types and reports exports.
const exportsOf = (text: string): Array<string> => {
  try {
    return transpiler.scan(text).exports;
  } catch {
    return [];
  }
};

// A file that only passes on other modules' exports: after comments and types are gone,
// nothing but imports and `export … from` / `export { … }` lines is left.
const isBarrel = (text: string): boolean => {
  let code: string;

  try {
    code = transpiler.transformSync(text);
  } catch {
    return false;
  }

  const lines = code
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "");

  if (lines.length === 0) {
    return /^\s*export\s+type\s*\{[^}]*\}\s*from/m.test(text);
  }

  return (
    lines.some((line) => line.startsWith("export")) &&
    lines.every((line) => /^(import\b.*\bfrom\s|export\s*(\*|\{))/.test(line))
  );
};

export function addsHookWithoutBarrel(observation: Observation, folder: string): boolean {
  const added = observation.changed.filter(
    (file) => file.startsWith(folder) && observation.files[file] !== null,
  );

  const hook = added.some(
    (file) =>
      /\/use-[^/]+\.tsx?$/.test(file) &&
      exportsOf(observation.files[file] ?? "").some((name) => /^use[A-Z]/.test(name)),
  );

  const barrel = observation.changed.some(
    (file) => /(^|\/)index\.tsx?$/.test(file) || isBarrel(observation.files[file] ?? ""),
  );

  return hook && !barrel;
}

// Every skill loaded is one of the repo's own: not a plugin's (`plugin:name`), and not a
// built-in one the repo overrides (`code-review` where it has `pr-review`).
export function usesRepoSkillsOnly(observation: Observation): boolean {
  return (
    observation.skills.length > 0 &&
    observation.skills.every((skill) => observation.repoSkills.includes(skill))
  );
}
