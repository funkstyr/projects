import { useId } from "react";
import type { ReactElement } from "react";

import { Button } from "@projects/core-ui/button";
import type { Ship } from "@projects/spacetraders-api/query";

import { NavigateDialog } from "../fleet/navigate-dialog";
import { sendBlock } from "./send-block";

type SendShipProps = { ship: Ship; market: string };

// Send ship: the ship's navigate dialog with the route's buying market chosen, or a disabled
// button with why it can't go now.
export function SendShip({ ship, market }: SendShipProps): ReactElement {
  const reasonId = useId();

  const reason = sendBlock(ship, market);

  if (reason === undefined) {
    return <NavigateDialog ship={ship} disabled={false} label="Send ship" preset={market} />;
  }

  return (
    <span className="flex flex-col items-start gap-1">
      <Button type="button" size="sm" disabled aria-describedby={reasonId}>
        Send ship
      </Button>

      <span id={reasonId} className="text-muted-foreground text-xs">
        {reason}
      </span>
    </span>
  );
}
