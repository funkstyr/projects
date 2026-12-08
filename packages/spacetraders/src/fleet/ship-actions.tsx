import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import {
  createSurveyMutation,
  dockShipMutation,
  orbitShipMutation,
  refuelShipMutation,
} from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { activeAgent, defaultSessionStore } from "../session/session-store";
import { defaultSurveyStore, saveSurveys } from "../survey/survey-store";
import { useCountdown } from "../time/use-countdown";
import { ActionButton } from "./action-button";
import { ChartAction } from "./chart-action";
import { ExtractAction } from "./extract-action";
import { FlightModeSelect } from "./flight-mode-select";
import { NavigateDialog } from "./navigate-dialog";
import { RefineAction } from "./refine-action";
import { actionBlock, shipCapabilities } from "./ship-capabilities";
import { SiphonAction } from "./siphon-action";
import { useShipMutation } from "./use-ship-mutation";

const noop = (): void => undefined;

// Orbit when docked; Dock and Navigate in orbit; Refuel when docked. Survey (with a surveyor),
// Extract (with a mining laser), Siphon (with a gas siphon) and Refine (with a refinery) only for
// a ship that has them, each disabled with its reason (ship-capabilities) when it can't run now.
// Chart for every ship, enabled at an uncharted waypoint.
export function ShipActions({ ship }: { ship: Ship }): ReactElement {
  const { symbol: shipSymbol } = ship;

  const vars = useMemo(() => ({ path: { shipSymbol } }), [shipSymbol]);

  const docked = ship.nav.status === "DOCKED";
  const inOrbit = ship.nav.status === "IN_ORBIT";

  const cooldown = useCountdown(ship.cooldown.expiration, noop);

  const orbit = useShipMutation(shipSymbol, orbitShipMutation());

  const dock = useShipMutation(shipSymbol, dockShipMutation());

  const refuel = useShipMutation(shipSymbol, refuelShipMutation());

  const survey = useShipMutation(shipSymbol, createSurveyMutation());

  const capabilities = shipCapabilities(ship);

  const canSurvey = capabilities.includes("survey");

  const canExtract = capabilities.includes("extract");

  const canSiphon = capabilities.includes("siphon");

  const canRefine = capabilities.includes("refine");

  const surveyBlock = actionBlock(ship, "survey", !cooldown.done);

  const extractBlock = actionBlock(ship, "extract", !cooldown.done);

  const siphonBlock = actionBlock(ship, "siphon", !cooldown.done);

  const refineBlock = actionBlock(ship, "refine", !cooldown.done);

  const cooldownLabel = cooldown.done ? "" : cooldown.label;

  const { mutate: orbitMutate } = orbit;

  const runOrbit = useCallback(() => orbitMutate(vars), [orbitMutate, vars]);

  const { mutate: dockMutate } = dock;

  const runDock = useCallback(() => dockMutate(vars), [dockMutate, vars]);

  const { mutate: surveyMutate } = survey;

  // The returned surveys are saved under the active agent, until they expire.
  const runSurvey = useCallback(
    () =>
      surveyMutate(vars, {
        onSuccess: ({ data }) => {
          const agent = activeAgent(defaultSessionStore());

          if (agent !== undefined) {
            saveSurveys(defaultSurveyStore(), agent.id, data.surveys, Date.now());
          }
        },
      }),
    [surveyMutate, vars],
  );

  const { mutate: refuelMutate } = refuel;

  const runRefuel = useCallback(() => refuelMutate(vars), [refuelMutate, vars]);

  return (
    <section aria-label="Actions" className="flex flex-wrap items-start gap-2">
      <ActionButton
        disabled={!docked}
        pending={orbit.isPending}
        errorMessage={orbit.errorMessage}
        onClick={runOrbit}
      >
        Orbit
      </ActionButton>

      <ActionButton
        disabled={!inOrbit}
        pending={dock.isPending}
        errorMessage={dock.errorMessage}
        onClick={runDock}
      >
        Dock
      </ActionButton>

      <NavigateDialog ship={ship} disabled={!inOrbit} />

      {canSurvey ? (
        <ActionButton
          disabled={surveyBlock !== undefined}
          pending={survey.isPending}
          errorMessage={survey.errorMessage}
          reason={surveyBlock}
          onClick={runSurvey}
        >
          {cooldown.done ? "Survey" : `Survey (${cooldown.label})`}
        </ActionButton>
      ) : null}

      {canExtract ? (
        <ExtractAction ship={ship} block={extractBlock} cooldownLabel={cooldownLabel} />
      ) : null}

      {canSiphon ? (
        <SiphonAction ship={ship} block={siphonBlock} cooldownLabel={cooldownLabel} />
      ) : null}

      {canRefine ? (
        <RefineAction ship={ship} block={refineBlock} cooldownLabel={cooldownLabel} />
      ) : null}

      <ChartAction ship={ship} />

      <ActionButton
        disabled={!docked}
        pending={refuel.isPending}
        errorMessage={refuel.errorMessage}
        onClick={runRefuel}
      >
        Refuel
      </ActionButton>

      <FlightModeSelect ship={ship} />
    </section>
  );
}
