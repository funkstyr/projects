import { createContext, use } from "react";
import type { Context } from "react";

import type { ShipCargoItem } from "@projects/spacetraders-api/query";

type CargoHandlers = {
  canSell: boolean;
  busy: boolean;
  onSell: (item: ShipCargoItem) => void;
  onJettison: (item: ShipCargoItem) => void;
};

// The table's cells are defined once, outside render; the ship's state reaches them here.
export const CargoHandlersContext: Context<CargoHandlers | undefined> = createContext<
  CargoHandlers | undefined
>(undefined);

export function useCargoHandlers(): CargoHandlers {
  const handlers = use(CargoHandlersContext);

  if (handlers === undefined) {
    throw new Error("useCargoHandlers needs a CargoHandlersContext provider");
  }

  return handlers;
}
