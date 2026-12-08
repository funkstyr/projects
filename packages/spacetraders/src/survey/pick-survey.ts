import type { Survey } from "@projects/spacetraders-api/query";

// The surveys of one waypoint, in the order given.
export function surveysAt(
  surveys: ReadonlyArray<Survey>,
  waypointSymbol: string,
): ReadonlyArray<Survey> {
  return surveys.filter((survey) => survey.symbol === waypointSymbol);
}

const depositsOf = (survey: Survey, good: string | undefined): number =>
  good === undefined
    ? survey.deposits.length
    : survey.deposits.filter((deposit) => deposit.symbol === good).length;

// The survey to extract with: the most deposits of `good` (the last one chosen), else the most
// deposits of any good; a tie keeps the earlier survey (the sooner to expire).
export function defaultSurvey(
  surveys: ReadonlyArray<Survey>,
  good: string | undefined,
): Survey | undefined {
  const listsGood = surveys.some((survey) => depositsOf(survey, good) > 0);
  const by = listsGood ? good : undefined;

  return surveys.reduce<Survey | undefined>(
    (best, survey) =>
      best === undefined || depositsOf(survey, by) > depositsOf(best, by) ? survey : best,
    undefined,
  );
}
