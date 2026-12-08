import type { ReactElement } from "react";

import { Meter } from "@projects/core-ui/meter";
import type { Contract, ContractDeliverGood } from "@projects/spacetraders-api/query";

import { WaypointLink } from "../fleet/waypoint-link";
import { systemOfWaypoint } from "../nav/system-of-waypoint";
import { DeliverActions } from "./deliver-actions";

type DeliveryTermProps = { contractId: string; good: ContractDeliverGood; delivering: boolean };

function DeliveryTerm({ contractId, good, delivering }: DeliveryTermProps): ReactElement {
  const { tradeSymbol, destinationSymbol, unitsRequired, unitsFulfilled } = good;

  return (
    <li className="flex flex-col gap-1 text-sm">
      <div className="flex justify-between gap-2">
        <span>
          {tradeSymbol} to{" "}
          <WaypointLink
            systemSymbol={systemOfWaypoint(destinationSymbol)}
            waypointSymbol={destinationSymbol}
          />
        </span>

        <span>
          {unitsFulfilled}/{unitsRequired}
        </span>
      </div>

      <Meter aria-label={tradeSymbol} value={unitsFulfilled} max={Math.max(unitsRequired, 1)} />

      {delivering ? <DeliverActions contractId={contractId} good={good} /> : null}
    </li>
  );
}

export function DeliveryTerms({ contract }: { contract: Contract }): ReactElement {
  const goods = contract.terms.deliver ?? [];
  const delivering = contract.accepted && !contract.fulfilled;

  return (
    <ul className="flex flex-col gap-3">
      {goods.map((good) => (
        <DeliveryTerm
          key={`${good.tradeSymbol}@${good.destinationSymbol}`}
          contractId={contract.id}
          good={good}
          delivering={delivering}
        />
      ))}
    </ul>
  );
}
