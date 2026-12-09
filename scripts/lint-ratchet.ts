// Pure: the size and complexity ratchet over a PR's changed files. A file (or
// function) may stay over `max-lines` / `complexity` as it was on the merge
// base, but not cross the limit or grow while over it. scripts/lint-report.ts
// measures both sides with scripts/lint-measure.ts and fails on a violation.

export type RatchetRule = "max-lines" | "complexity";

// One thing over a limit: a file's line count, or a function's complexity
// (keyed by its name, or its kind when anonymous, so moving it doesn't matter).
export type Measure = {
  readonly file: string;
  readonly rule: RatchetRule;
  readonly key: string;
  readonly value: number;
};

export type Violation = Measure & {
  // Under the limit (or absent) on the merge base, or over it there and larger now.
  readonly kind: "crossed" | "grew";
  readonly before: number | undefined;
};

export const RATCHET_RULES: ReadonlyArray<RatchetRule> = ["max-lines", "complexity"];

const LINES = /^File has too many lines \((\d+)\)/;

const COMPLEXITY = /^(.*?) has a complexity of (\d+)/;

// The measure an oxlint `max-lines` or `complexity` diagnostic reports, if it's one of those.
export function measureOf(file: string, code: string, message: string): Measure | undefined {
  if (code.endsWith("(max-lines)")) {
    const lines = LINES.exec(message);

    return lines ? { file, rule: "max-lines", key: file, value: Number(lines[1]) } : undefined;
  }

  if (code.endsWith("(complexity)")) {
    const match = COMPLEXITY.exec(message);

    return match
      ? { file, rule: "complexity", key: match[1] ?? "", value: Number(match[2]) }
      : undefined;
  }

  return undefined;
}

// The measures for a (file, rule) that HEAD's real lint warned on. Measuring
// runs both rules on a file without the config's overrides, so this is what
// keeps a file exempt from max-lines (but over on complexity) exempt.
export function warnedMeasures(
  measures: ReadonlyArray<Measure>,
  warned: ReadonlyArray<{ readonly file: string; readonly rule: string }>,
): Array<Measure> {
  const keys = new Set(
    warned.flatMap((w) =>
      RATCHET_RULES.flatMap((rule) =>
        w.rule.endsWith(`(${rule})`) ? [`${w.file}\u0000${rule}`] : [],
      ),
    ),
  );

  return measures.filter((m) => keys.has(`${m.file}\u0000${m.rule}`));
}

const groupKey = (m: Measure): string => `${m.file}\u0000${m.rule}\u0000${m.key}`;

function grouped(measures: ReadonlyArray<Measure>): Map<string, Array<number>> {
  const groups = new Map<string, Array<number>>();

  for (const m of measures) {
    groups.set(groupKey(m), [...(groups.get(groupKey(m)) ?? []), m.value]);
  }

  for (const values of groups.values()) {
    values.sort((a, b) => b - a);
  }

  return groups;
}

// What crossed a limit or grew past where the merge base had it. `base` is
// keyed by the head path (a renamed file's base measures use its new name).
export function ratchetViolations(
  head: ReadonlyArray<Measure>,
  base: ReadonlyArray<Measure>,
): Array<Violation> {
  const before = grouped(base);
  const seen = new Map<string, number>();
  const sorted = head.toSorted((a, b) => b.value - a.value);
  const violations: Array<Violation> = [];

  for (const m of sorted) {
    const rank = seen.get(groupKey(m)) ?? 0;
    const was = before.get(groupKey(m))?.[rank];

    seen.set(groupKey(m), rank + 1);

    if (was === undefined) {
      violations.push({ ...m, kind: "crossed", before: undefined });
    } else if (m.value > was) {
      violations.push({ ...m, kind: "grew", before: was });
    }
  }

  return violations.toSorted((a, b) => a.file.localeCompare(b.file) || a.key.localeCompare(b.key));
}

const inline = (text: string): string => text.replaceAll("`", "'").replaceAll("\n", " ");

function what(v: Violation): string {
  return v.rule === "max-lines" ? `${v.value} lines` : `${inline(v.key)}: complexity ${v.value}`;
}

export function violationItem(v: Violation): string {
  const change = v.kind === "crossed" ? "newly over the limit" : `grew from ${v.before}`;

  return `- \`${inline(v.file)}\` **${v.rule}**: ${what(v)}, ${change}`;
}
