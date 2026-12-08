import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useLiveQuery } from "@tanstack/react-db";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import {
  apiErrorCode,
  extractResourcesMutation,
  extractResourcesWithSurveyMutation,
} from "@projects/spacetraders-api/query";
import type { Ship, ExtractionYield, Survey } from "@projects/spacetraders-api/query";

import { useSession } from "../session/use-session";
import { defaultSurvey, surveysAt } from "../survey/pick-survey";
import { defaultSurveyStore, forgetSurvey, liveSurveys } from "../survey/survey-store";
import { surveyLabel } from "../survey/survey-text";
import { useNow } from "../time/use-now";
import { ActionButton } from "./action-button";
import { useShipMutation } from "./use-ship-mutation";

const NO_SURVEY = "none";

// The API's codes for a survey it no longer takes: expired, exhausted.
const SPENT_SURVEY_CODES = new Set([4221, 4224]);

const TICK_MS = 15_000;

type ExtractActionProps = { ship: Ship; block: string | undefined; cooldownLabel: string };

// The agent's unexpired surveys of the waypoint the ship is at.
function useSurveysHere(ship: Ship): ReadonlyArray<Survey> {
  const store = defaultSurveyStore();

  const { data: rows } = useLiveQuery(() => store.surveys, [store]);

  const agentSymbol = useSession().agent?.id;

  const now = useNow(TICK_MS);

  return useMemo(
    () =>
      agentSymbol === undefined
        ? []
        : surveysAt(liveSurveys(rows ?? [], agentSymbol, now), ship.nav.waypointSymbol),
    [rows, agentSymbol, now, ship.nav.waypointSymbol],
  );
}

// Extract, with one of this waypoint's surveys (default: the most deposits of the last good
// extracted) or none. A survey the server says is spent is forgotten; each yield is announced.
export function ExtractAction({ ship, block, cooldownLabel }: ExtractActionProps): ReactElement {
  const { symbol: shipSymbol } = ship;

  const surveys = useSurveysHere(ship);

  const [chosen, setChosen] = useState<string | undefined>(undefined);

  const [lastYield, setLastYield] = useState<ExtractionYield | undefined>(undefined);

  const picked =
    chosen === NO_SURVEY
      ? undefined
      : (surveys.find((survey) => survey.signature === chosen) ??
        defaultSurvey(surveys, lastYield?.symbol));

  const plain = useShipMutation(shipSymbol, extractResourcesMutation());

  const withSurvey = useShipMutation(shipSymbol, extractResourcesWithSurveyMutation());

  const { mutate: plainMutate } = plain;

  const { mutate: surveyMutate } = withSurvey;

  const run = useCallback(() => {
    const path = { shipSymbol };

    const onSuccess = ({ data }: { data: { extraction: { yield: ExtractionYield } } }) => {
      setLastYield(data.extraction.yield);
    };

    if (picked === undefined) {
      plainMutate({ path }, { onSuccess });

      return;
    }

    surveyMutate(
      { path, body: picked },
      {
        onSuccess,
        onError: (error) => {
          if (SPENT_SURVEY_CODES.has(apiErrorCode(error) ?? 0)) {
            forgetSurvey(defaultSurveyStore(), picked.signature);
          }
        },
      },
    );
  }, [picked, plainMutate, surveyMutate, shipSymbol]);

  const items = useMemo(
    () => [
      ...surveys.map((survey) => ({ value: survey.signature, label: surveyLabel(survey) })),
      { value: NO_SURVEY, label: "No survey" },
    ],
    [surveys],
  );

  const pick = useCallback((next: string | null) => {
    setChosen(next ?? undefined);
  }, []);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-start gap-2">
        {surveys.length === 0 ? null : (
          <Select items={items} value={picked?.signature ?? NO_SURVEY} onValueChange={pick}>
            <SelectTrigger aria-label="Extract with" className="max-w-72">
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {items.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <ActionButton
          disabled={block !== undefined}
          pending={plain.isPending || withSurvey.isPending}
          errorMessage={withSurvey.errorMessage ?? plain.errorMessage}
          reason={block}
          onClick={run}
        >
          {cooldownLabel === "" ? "Extract" : `Extract (${cooldownLabel})`}
        </ActionButton>
      </div>

      <output className="text-muted-foreground text-xs">
        {lastYield === undefined ? "" : `Extracted ${lastYield.units} ${lastYield.symbol}`}
      </output>
    </div>
  );
}
