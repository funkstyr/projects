import type { Survey } from "@projects/spacetraders-api/query";

export const SIZE_LABELS = {
  SMALL: "Small",
  MODERATE: "Moderate",
  LARGE: "Large",
} as const satisfies Record<Survey["size"], string>;

// "2 IRON_ORE, 1 COPPER_ORE": each deposit and how often the survey lists it (the odds of
// extracting it), most listed first.
export function depositCounts(survey: Survey): string {
  const counts = Map.groupBy(survey.deposits, (deposit) => deposit.symbol);

  return [...counts]
    .toSorted(([, a], [, b]) => b.length - a.length)
    .map(([symbol, deposits]) => `${deposits.length} ${symbol}`)
    .join(", ");
}

// A survey in a picker: "Moderate · 2 IRON_ORE, 1 COPPER_ORE".
export function surveyLabel(survey: Survey): string {
  return `${SIZE_LABELS[survey.size]} · ${depositCounts(survey)}`;
}
