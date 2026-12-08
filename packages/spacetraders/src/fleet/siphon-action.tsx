import { useCallback, useState } from "react";
import type { ReactElement } from "react";

import { siphonResourcesMutation } from "@projects/spacetraders-api/query";
import type { Ship, SiphonYield } from "@projects/spacetraders-api/query";

import { ActionButton } from "./action-button";
import { useShipMutation } from "./use-ship-mutation";

type SiphonActionProps = { ship: Ship; block: string | undefined; cooldownLabel: string };

// Siphon gas at a gas giant: the hold and cooldown follow the response (useShipMutation), the
// yield is announced.
export function SiphonAction({ ship, block, cooldownLabel }: SiphonActionProps): ReactElement {
  const { symbol: shipSymbol } = ship;

  const [lastYield, setLastYield] = useState<SiphonYield | undefined>(undefined);

  const siphon = useShipMutation(shipSymbol, siphonResourcesMutation());

  const { mutate } = siphon;

  const run = useCallback(() => {
    mutate(
      { path: { shipSymbol } },
      {
        onSuccess: ({ data }) => {
          setLastYield(data.siphon.yield);
        },
      },
    );
  }, [mutate, shipSymbol]);

  return (
    <div className="flex flex-col gap-1">
      <ActionButton
        disabled={block !== undefined}
        pending={siphon.isPending}
        errorMessage={siphon.errorMessage}
        reason={block}
        onClick={run}
      >
        {cooldownLabel === "" ? "Siphon" : `Siphon (${cooldownLabel})`}
      </ActionButton>

      <output className="text-muted-foreground text-xs">
        {lastYield === undefined ? "" : `Siphoned ${lastYield.units} ${lastYield.symbol}`}
      </output>
    </div>
  );
}
