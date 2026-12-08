import { useId, useMemo } from "react";
import type { ReactElement } from "react";
import { useLiveQuery } from "@tanstack/react-db";

import type { Survey } from "@projects/spacetraders-api/query";

import { WaypointLink } from "../fleet/waypoint-link";
import { systemOfWaypoint } from "../nav/system-of-waypoint";
import { useSession } from "../session/use-session";
import { formatTimeLeft } from "../time/format-time-left";
import { useNow } from "../time/use-now";
import { defaultSurveyStore, liveSurveys } from "./survey-store";

// Surveys last minutes: their time left ticks every 15 seconds.
const TICK_MS = 15_000;

const SIZE_LABELS = {
  SMALL: "Small",
  MODERATE: "Moderate",
  LARGE: "Large",
} as const satisfies Record<Survey["size"], string>;

// "2 IRON_ORE, 1 COPPER_ORE": each deposit and how often the survey lists it (the odds of
// extracting it), most listed first.
function depositCounts(survey: Survey): string {
  const counts = Map.groupBy(survey.deposits, (deposit) => deposit.symbol);

  return [...counts]
    .toSorted(([, a], [, b]) => b.length - a.length)
    .map(([symbol, deposits]) => `${deposits.length} ${symbol}`)
    .join(", ");
}

// The active agent's surveys that haven't expired: waypoint, size, deposits and time left.
export function SurveyList(): ReactElement {
  const headingId = useId();

  const store = defaultSurveyStore();

  const { data: rows } = useLiveQuery(() => store.surveys, [store]);

  const now = useNow(TICK_MS);

  // Live: the session store is read through its own subscription, not a one-off snapshot.
  const agentSymbol = useSession().agent?.id;

  const surveys = useMemo(
    () => (agentSymbol === undefined ? [] : liveSurveys(rows ?? [], agentSymbol, now)),
    [rows, agentSymbol, now],
  );

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="text-base font-semibold">
        Surveys
      </h2>

      {surveys.length === 0 ? (
        <p className="text-muted-foreground text-sm">No surveys yet.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {surveys.map((survey) => (
            <li key={survey.signature}>
              <WaypointLink
                systemSymbol={systemOfWaypoint(survey.symbol)}
                waypointSymbol={survey.symbol}
                className="pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
              />
              {` · ${SIZE_LABELS[survey.size]} · ${depositCounts(survey)} · `}
              <span className="text-muted-foreground">
                {formatTimeLeft(survey.expiration, now)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
