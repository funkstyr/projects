import { createContext, use, useCallback, useMemo } from "react";
import type { Context, ReactElement } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import {
  apiErrorMessage,
  getMyAgentQueryKey,
  getMyShipsQueryKey,
  getShipyardOptions,
  getShipyardQueryKey,
  purchaseShipMutation,
} from "@projects/spacetraders-api/query";
import type { GetMyAgentResponse, ShipType } from "@projects/spacetraders-api/query";

import { DataTable } from "../ui/data-table";
import { publicQuery } from "../ui/public-query";
import { columnHelper } from "../ui/table-features";

// A type sold here; name and price are known only while one of your ships is here.
type ShipOffer = { type: ShipType; name: string | undefined; price: number | undefined };

type ShipyardHandlers = { busy: boolean; onBuy: (type: ShipType) => void };

const ShipyardHandlersContext: Context<ShipyardHandlers> = createContext<ShipyardHandlers>({
  busy: true,
  onBuy: () => undefined,
});

function BuyShip({ offer }: { offer: ShipOffer }): ReactElement | null {
  const { busy, onBuy } = use(ShipyardHandlersContext);

  const buy = useCallback(() => onBuy(offer.type), [offer.type, onBuy]);

  if (offer.price === undefined) {
    return null;
  }

  return (
    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={buy}>
      Buy {offer.type}
    </Button>
  );
}

const helper = columnHelper<ShipOffer>();

const COLUMNS = [
  helper.accessor("type", { header: "Type" }),
  helper.accessor((offer) => offer.name ?? "", { id: "name", header: "Name" }),
  helper.accessor((offer) => offer.price?.toLocaleString("en-US") ?? "", {
    id: "price",
    header: "Price",
  }),
  helper.display({ id: "buy", header: "Buy", cell: ({ row }) => <BuyShip offer={row.original} /> }),
];

type ShipyardPanelProps = { systemSymbol: string; waypointSymbol: string };

// Ship types for sale, their prices, and Buy. A purchase writes the returned agent (credits) and
// refetches your fleet and the shipyard.
export function ShipyardPanel({ systemSymbol, waypointSymbol }: ShipyardPanelProps): ReactElement {
  const client = useQueryClient();

  const shipyard = useQuery(
    publicQuery(getShipyardOptions({ path: { systemSymbol, waypointSymbol } })),
  );

  const offers = useMemo(() => {
    const data = shipyard.data?.data;

    return (data?.shipTypes ?? []).map(({ type }) => {
      const ship = data?.ships?.find((candidate) => candidate.type === type);

      return { type, name: ship?.name, price: ship?.purchasePrice };
    });
  }, [shipyard.data]);

  const { mutate, isPending, error } = useMutation({
    ...purchaseShipMutation(),
    onSuccess: ({ data }) => {
      client.setQueryData<GetMyAgentResponse>(getMyAgentQueryKey(), { data: data.agent });

      void client.invalidateQueries({ queryKey: getMyShipsQueryKey() });

      void client.invalidateQueries({
        queryKey: getShipyardQueryKey({ path: { systemSymbol, waypointSymbol } }),
      });
    },
  });

  const onBuy = useCallback(
    (shipType: ShipType) => mutate({ body: { shipType, waypointSymbol } }),
    [mutate, waypointSymbol],
  );

  const handlers = useMemo(() => ({ busy: isPending, onBuy }), [isPending, onBuy]);

  return (
    <section aria-label="Shipyard" className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">Shipyard</h2>

      {error === null ? null : (
        <p role="alert" className="text-destructive text-xs">
          {apiErrorMessage(error)}
        </p>
      )}

      {shipyard.isError ? (
        <p role="alert" className="text-destructive text-xs">
          Could not load the shipyard. {apiErrorMessage(shipyard.error)}
        </p>
      ) : null}

      <ShipyardHandlersContext value={handlers}>
        <DataTable data={offers} columns={COLUMNS} emptyText="No ships for sale" />
      </ShipyardHandlersContext>
    </section>
  );
}
