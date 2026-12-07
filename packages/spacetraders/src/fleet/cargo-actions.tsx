import { useCallback } from "react";
import type { ReactElement } from "react";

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

import { useCargoHandlers } from "./cargo-handlers";

// Sell the stack (up to the docked market's trade volume), or jettison it after a confirm (it is
// gone for good). A stack the market can't take says why.
export function CargoActions({ item }: { item: ShipCargoItem }): ReactElement {
  const { busy, saleOf, onSell, onJettison } = useCargoHandlers();

  const sale = saleOf(item);
  const units = "units" in sale ? sale.units : 0;
  const reason = "reason" in sale ? sale.reason : undefined;

  const sell = useCallback(() => onSell(item, units), [item, onSell, units]);

  const jettison = useCallback(() => onJettison(item), [item, onJettison]);

  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-label={units === 0 ? `Sell ${item.symbol}` : `Sell ${units} ${item.symbol}`}
        disabled={units === 0 || busy}
        onClick={sell}
      >
        {units === 0 ? "Sell" : `Sell ${units}`}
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

      {reason === undefined ? null : (
        <span className="text-muted-foreground text-xs">{reason}</span>
      )}
    </div>
  );
}
