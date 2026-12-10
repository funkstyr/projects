// Pure comparison for the lint suppression budget; scripts/lint-suppression-budget.ts does the I/O.
//
// lint-suppression-budget.json holds how many disable directives turn off each rule. A rule
// suppressed more often than its budget (or at all, with none) fails the gate: fix the code,
// or raise the budget in a change a reviewer sees (the file rates high risk). A rule suppressed
// less often passes, with a prompt to run `bun lint:budget:update` and commit the lower count.

export type Budget = Readonly<Record<string, number>>;

export type Overrun = { readonly rule: string; readonly budget: number; readonly count: number };

export type BudgetResult = {
  readonly over: ReadonlyArray<Overrun>;
  readonly under: ReadonlyArray<Overrun>;
};

const PREFIX = "disables ";

// One name per rule: oxlint takes `eslint/x` for `x`, and `@typescript-eslint/x` for `typescript/x`.
function canonicalRule(rule: string): string {
  if (rule.startsWith("eslint/")) {
    return rule.slice("eslint/".length);
  }

  return rule.startsWith("@typescript-eslint/")
    ? `typescript/${rule.slice("@typescript-eslint/".length)}`
    : rule;
}

/** Per rule, the directives that turn it off, from `local/disable-directive-inventory`'s messages. */
export function countSuppressions(messages: ReadonlyArray<string>): Budget {
  const counts = new Map<string, number>();

  for (const message of messages) {
    const rules = message.startsWith(PREFIX) ? message.slice(PREFIX.length).split(",") : [];

    for (const rule of new Set(rules.map(canonicalRule))) {
      counts.set(rule, (counts.get(rule) ?? 0) + 1);
    }
  }

  return Object.fromEntries(counts);
}

const byRule = (a: Overrun, b: Overrun): number => a.rule.localeCompare(b.rule);

export function checkBudget(budget: Budget, counts: Budget): BudgetResult {
  const rules = new Set([...Object.keys(budget), ...Object.keys(counts)]);

  const all = [...rules].map((rule) => ({
    rule,
    budget: budget[rule] ?? 0,
    count: counts[rule] ?? 0,
  }));

  return {
    over: all.filter((entry) => entry.count > entry.budget).toSorted(byRule),
    under: all.filter((entry) => entry.count < entry.budget).toSorted(byRule),
  };
}

/** The budget file's contents for `counts`: rules sorted, so an update diffs only what moved. */
export function toBudget(counts: Budget): Budget {
  return Object.fromEntries(
    Object.entries(counts)
      .filter(([, count]) => count > 0)
      .toSorted(([a], [b]) => a.localeCompare(b)),
  );
}

const line = ({ rule, budget, count }: Overrun): string =>
  `  ${rule}: ${count} suppressions, budget ${budget}`;

export function renderBudget(result: BudgetResult): string {
  const parts: Array<string> = [];

  if (result.over.length > 0) {
    parts.push(
      "Lint suppressions over budget (lint-suppression-budget.json):",
      ...result.over.map(line),
      "Remove the new disable directive and fix the code. If the suppression is right, raise the",
      "rule's budget in lint-suppression-budget.json and say why in the PR (it rates high risk).",
    );
  }

  if (result.under.length > 0) {
    parts.push(
      "Fewer lint suppressions than budgeted:",
      ...result.under.map(line),
      "Run `bun lint:budget:update` and commit lint-suppression-budget.json to lock the lower count in.",
    );
  }

  return parts.join("\n");
}
