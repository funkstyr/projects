import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { getMyShipOptions } from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { useKnowSystems } from "../galaxy/use-know-systems";
import { myQuery } from "../session/reset";
import { SurveyList } from "../survey/survey-list";
import { CargoTable } from "./cargo-table";
import { NavPanel } from "./nav-panel";
import { ShipActions } from "./ship-actions";
import { shipCapabilities } from "./ship-capabilities";
import { ShipMeters } from "./ship-meters";
import { useArrivalRefetch } from "./use-arrival-refetch";

// A ship that surveys or extracts: the agent's surveys are listed on its screen.
function mines(ship: Ship): boolean {
  return shipCapabilities(ship).some(
    (capability) => capability === "survey" || capability === "extract",
  );
}

export function ShipScreen({ shipSymbol }: { shipSymbol: string }): ReactElement {
  const shipQuery = useQuery(myQuery(getMyShipOptions({ path: { shipSymbol } })));

  const refetchShip = useArrivalRefetch(shipSymbol);

  const { refetch } = shipQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const ship = shipQuery.data?.data;

  useKnowSystems(ship === undefined ? [] : [ship.nav.systemSymbol], "ship");

  if (ship === undefined) {
    if (shipQuery.isError) {
      return (
        <div role="alert" className="flex flex-col items-start gap-2 text-sm">
          <p>Could not load ship {shipSymbol}.</p>

          <Button type="button" size="sm" onClick={retry}>
            Retry
          </Button>
        </div>
      );
    }

    return <p className="text-muted-foreground text-sm">Loading ship...</p>;
  }

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold">{ship.symbol}</h1>

        <p className="text-muted-foreground text-sm">{ship.registration.role}</p>
      </header>

      <NavPanel ship={ship} onArrive={refetchShip} />

      <ShipActions ship={ship} />

      {mines(ship) ? <SurveyList /> : null}

      <ShipMeters ship={ship} />

      <CargoTable ship={ship} />
    </section>
  );
}
