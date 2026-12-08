import { type } from "arktype";
import type { Type } from "arktype";

import { perStorage } from "@projects/local-store/browser-storage";
import type { StorageApi } from "@projects/local-store/browser-storage";
import { createRowCollection, remove } from "@projects/local-store/row-collection";
import type { RowCollection } from "@projects/local-store/row-collection";
import type { Survey } from "@projects/spacetraders-api/query";

// One survey as the API returned it (Extract with a survey sends it back whole), under the agent
// that made it. id is the survey's signature.
export type SurveyRow = Survey & { id: string; agentSymbol: string };

const surveySchema: Type<SurveyRow> = type({
  id: "string",
  agentSymbol: "string",
  signature: "string",
  symbol: "string",
  deposits: type({ symbol: "string" }).array(),
  expiration: "string",
  size: "'SMALL' | 'MODERATE' | 'LARGE'",
});

export type SurveyStore = { surveys: RowCollection<SurveyRow, string> };

export function createSurveyStore(storage: StorageApi): SurveyStore {
  return {
    surveys: createRowCollection<SurveyRow, string>({
      storageKey: "spacetraders:surveys",
      storage,
      schema: surveySchema,
    }),
  };
}

export const defaultSurveyStore: () => SurveyStore = perStorage(createSurveyStore);

const expiredAt = (now: number) => (survey: Survey) => Date.parse(survey.expiration) <= now;

// Saves `agentSymbol`'s new surveys, leaving out any already expired, and deletes every agent's
// expired rows (and rows the new ones replace) in the same write.
export function saveSurveys(
  store: SurveyStore,
  agentSymbol: string,
  surveys: ReadonlyArray<Survey>,
  now: number,
): void {
  const expired = expiredAt(now);

  const added = new Map(
    surveys.flatMap((survey) =>
      expired(survey)
        ? []
        : [[survey.signature, { ...survey, id: survey.signature, agentSymbol }] as const],
    ),
  );

  const deletes = store.surveys.toArray
    .filter((row) => expired(row) || added.has(row.id))
    .map((row) => row.id);

  if (deletes.length > 0) {
    store.surveys.delete(deletes);
  }

  if (added.size > 0) {
    store.surveys.insert([...added.values()]);
  }
}

// `agentSymbol`'s surveys that haven't expired by `now`, as the API returned them, soonest to
// expire first.
export function liveSurveys(
  rows: ReadonlyArray<SurveyRow>,
  agentSymbol: string,
  now: number,
): ReadonlyArray<Survey> {
  const expired = expiredAt(now);

  return rows
    .filter((row) => row.agentSymbol === agentSymbol && !expired(row))
    .toSorted((a, b) => a.expiration.localeCompare(b.expiration))
    .map(({ signature, symbol, deposits, expiration, size }) => ({
      signature,
      symbol,
      deposits: deposits.map((deposit) => ({ symbol: deposit.symbol })),
      expiration,
      size,
    }));
}

// Deletes one survey (the server reported it exhausted or expired).
export function forgetSurvey(store: SurveyStore, signature: string): void {
  remove(store.surveys, signature);
}
