import { useCallback } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { deliverContractMutation } from "@projects/spacetraders-api/query";
import type { ContractDeliverGood, Ship } from "@projects/spacetraders-api/query";

import { allShipsQuery } from "../fleet/all-ships-query";
import { useContractMutation } from "./use-contract-mutation";

type Candidate = { ship: Ship; units: number };

// Ships docked at the destination that hold the good, with how many units they would deliver.
function candidates(ships: ReadonlyArray<Ship>, good: ContractDeliverGood): Array<Candidate> {
  const remaining = good.unitsRequired - good.unitsFulfilled;

  return ships.flatMap((ship) => {
    const held = ship.cargo.inventory.find((item) => item.symbol === good.tradeSymbol)?.units ?? 0;

    const here = ship.nav.status === "DOCKED" && ship.nav.waypointSymbol === good.destinationSymbol;

    return here && held > 0 && remaining > 0 ? [{ ship, units: Math.min(held, remaining) }] : [];
  });
}

type DeliverActionsProps = { contractId: string; good: ContractDeliverGood };

// One button per eligible ship for a good, with the delivery's failure under them.
export function DeliverActions({ contractId, good }: DeliverActionsProps): ReactElement | null {
  const shipsQuery = useQuery(allShipsQuery());

  const { mutate, isPending, errorMessage } = useContractMutation(
    contractId,
    deliverContractMutation(),
  );

  const deliver = useCallback(
    (shipSymbol: string, units: number) => {
      mutate({
        path: { contractId },
        body: { shipSymbol, tradeSymbol: good.tradeSymbol, units },
      });
    },
    [mutate, contractId, good.tradeSymbol],
  );

  const options = candidates(shipsQuery.data ?? [], good);

  if (options.length === 0 && errorMessage === undefined) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap gap-2">
        {options.map(({ ship, units }) => (
          <DeliverButton
            key={ship.symbol}
            shipSymbol={ship.symbol}
            units={units}
            tradeSymbol={good.tradeSymbol}
            disabled={isPending}
            onDeliver={deliver}
          />
        ))}
      </div>

      {errorMessage === undefined ? null : (
        <p role="alert" className="text-destructive text-xs">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

type DeliverButtonProps = {
  shipSymbol: string;
  units: number;
  tradeSymbol: string;
  disabled: boolean;
  onDeliver: (shipSymbol: string, units: number) => void;
};

function DeliverButton({
  shipSymbol,
  units,
  tradeSymbol,
  disabled,
  onDeliver,
}: DeliverButtonProps): ReactElement {
  const click = useCallback(() => {
    onDeliver(shipSymbol, units);
  }, [onDeliver, shipSymbol, units]);

  return (
    <Button type="button" size="sm" disabled={disabled} onClick={click}>
      Deliver {units} {tradeSymbol} from {shipSymbol}
    </Button>
  );
}
