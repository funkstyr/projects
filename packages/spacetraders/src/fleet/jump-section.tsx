import { useCallback, useId, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import {
  apiErrorMessage,
  getJumpGateOptions,
  jumpShipMutation,
} from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { useKnowSystems } from "../galaxy/use-know-systems";
import { systemOfWaypoint } from "../nav/system-of-waypoint";
import { useCountdown } from "../time/use-countdown";
import { STATIC_STALE_MS, publicQuery } from "../ui/public-query";
import { jumpBlock } from "./jump-block";
import { useShipMutation } from "./use-ship-mutation";

type JumpSectionProps = {
  ship: Ship;
  // Whether the dialog is open: the gate's connections load only then.
  open: boolean;
  onJumped: () => void;
};

const NO_CONNECTIONS: ReadonlyArray<string> = [];

const noop = (): void => undefined;

// The navigate dialog's jump, for a ship at a jump gate: pick one of the gate's connections and
// jump there (instant; it buys a unit of antimatter at the gate's market and starts a cooldown).
// Disabled with its reason while the ship can't jump.
export function JumpSection({ ship, open, onJumped }: JumpSectionProps): ReactElement {
  const { symbol: shipSymbol } = ship;
  const { systemSymbol, waypointSymbol } = ship.nav;

  const [target, setTarget] = useState<string | null>(null);

  const gateQuery = useQuery({
    ...publicQuery(getJumpGateOptions({ path: { systemSymbol, waypointSymbol } })),
    staleTime: STATIC_STALE_MS,
    enabled: open,
  });

  const connections = gateQuery.data?.data.connections ?? NO_CONNECTIONS;

  const systems = useMemo(() => connections.map(systemOfWaypoint), [connections]);

  useKnowSystems(systems, "gate");

  const items = useMemo(
    () =>
      connections.map((gate) => ({
        value: gate,
        label: `${systemOfWaypoint(gate)} through ${gate}`,
      })),
    [connections],
  );

  const cooldown = useCountdown(ship.cooldown.expiration, noop);

  const block = jumpBlock(ship, !cooldown.done);

  const reasonId = useId();

  const { mutate, isPending, errorMessage } = useShipMutation(shipSymbol, jumpShipMutation());

  const jump = useCallback(() => {
    if (target === null) {
      return;
    }

    mutate({ path: { shipSymbol }, body: { waypointSymbol: target } }, { onSuccess: onJumped });
  }, [mutate, onJumped, shipSymbol, target]);

  return (
    <section aria-label="Jump" className="flex flex-col gap-2 border-t pt-3">
      <p className="text-muted-foreground text-xs">
        Jump to a system this gate connects to. It buys a unit of antimatter here.
      </p>

      {gateQuery.isError ? (
        <p role="alert" className="text-destructive text-xs">
          Could not load the gate&apos;s connections. {apiErrorMessage(gateQuery.error)}
        </p>
      ) : (
        <Select items={items} value={target} onValueChange={setTarget}>
          <SelectTrigger aria-label="Jump to">
            <SelectValue placeholder={gateQuery.isPending ? "Loading..." : "Pick a system"} />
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

      {errorMessage === undefined ? null : (
        <p role="alert" className="text-destructive text-xs">
          {errorMessage}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={target === null || block !== undefined || isPending}
          aria-describedby={block === undefined ? undefined : reasonId}
          onClick={jump}
        >
          Jump
        </Button>

        {block === undefined ? null : (
          <p id={reasonId} className="text-muted-foreground text-xs">
            {block}
          </p>
        )}
      </div>
    </section>
  );
}
