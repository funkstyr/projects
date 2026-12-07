import { createContext, use, useCallback } from "react";
import type { Context, ReactElement } from "react";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@projects/core-ui/alert-dialog";
import { Button } from "@projects/core-ui/button";
import type { ShipCargoItem } from "@projects/spacetraders-api/query";

type CargoHandlers = {
  canSell: boolean;
  busy: boolean;
  onSell: (item: ShipCargoItem) => void;
  onJettison: (item: ShipCargoItem) => void;
};

// The table's cells are defined once, outside render; the ship's state reaches them here.
export const CargoHandlersContext: Context<CargoHandlers> = createContext<CargoHandlers>({
  canSell: false,
  busy: true,
  onSell: () => undefined,
  onJettison: () => undefined,
});

// Sell a whole stack at the docked market, or jettison it after a confirm (it is gone for good).
export function CargoActions({ item }: { item: ShipCargoItem }): ReactElement {
  const { canSell, busy, onSell, onJettison } = use(CargoHandlersContext);

  const sell = useCallback(() => onSell(item), [item, onSell]);

  const jettison = useCallback(() => onJettison(item), [item, onJettison]);

  return (
    <div className="flex gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={`Sell ${item.symbol}`}
        disabled={!canSell || busy}
        onClick={sell}
      >
        Sell
      </Button>

      <AlertDialog>
        <AlertDialogTrigger
          size="sm"
          variant="outline"
          aria-label={`Jettison ${item.symbol}`}
          disabled={busy}
        >
          Jettison
        </AlertDialogTrigger>

        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Jettison {item.name}?</AlertDialogTitle>

            <AlertDialogDescription>
              {`${item.units} units are dumped into space. They can't be recovered.`}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogClose>Keep it</AlertDialogClose>

            <AlertDialogClose variant="destructive" value="confirm" action={jettison}>
              Jettison
            </AlertDialogClose>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
