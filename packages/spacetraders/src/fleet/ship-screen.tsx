import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { getMyShipOptions, getMyShipsQueryKey } from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { CargoTable } from "./cargo-table";
import { NavPanel } from "./nav-panel";
import { ShipActions } from "./ship-actions";
import { ShipMeters } from "./ship-meters";

export function ShipScreen({ shipSymbol }: { shipSymbol: string }): ReactElement {
  const client = useQueryClient();

  const options = getMyShipOptions({ path: { shipSymbol } });
  const shipQuery = useQuery(myQuery(options));

  const { queryKey } = options;

  // Arrival changes the ship's nav: fetch it (and the fleet list) once.
  const refetchShip = useCallback(() => {
    void client.invalidateQueries({ queryKey });
    void client.invalidateQueries({ queryKey: getMyShipsQueryKey() });
  }, [client, queryKey]);

  const { refetch } = shipQuery;

  const retry = useCallback(() => {
    void refetch();
  }, [refetch]);

  const ship = shipQuery.data?.data;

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

      <ShipMeters ship={ship} />

      <CargoTable ship={ship} />
    </section>
  );
}
