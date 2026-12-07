import { createContext } from "react";
import type { Context } from "react";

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
