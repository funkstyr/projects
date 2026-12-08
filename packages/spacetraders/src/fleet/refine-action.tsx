import { useCallback, useMemo, useState } from "react";
import type { ReactElement } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import { shipRefineMutation } from "@projects/spacetraders-api/query";
import type { Ship } from "@projects/spacetraders-api/query";

import { ActionButton } from "./action-button";
import { heldInput } from "./refine-inputs";
import type { RefineProduct } from "./ship-capabilities";
import { refineProducts } from "./ship-capabilities";
import { useShipMutation } from "./use-ship-mutation";

type RefineActionProps = { ship: Ship; block: string | undefined; cooldownLabel: string };

const CONSUMPTION_NOTE =
  "The API doesn't say how much ore each product takes: the server says if the hold is short.";

type Trade = { tradeSymbol: string; units: number };

const listTrades = (trades: ReadonlyArray<Trade>): string =>
  trades.map((trade) => `${trade.units} ${trade.tradeSymbol}`).join(", ");

// "IRON · 30 IRON_ORE in the hold": a product and how much of its input the hold has.
function productLabel(ship: Ship, product: RefineProduct): string {
  const { symbol, units } = heldInput(ship, product);

  return `${product} · ${units === 0 ? `no ${symbol}` : `${units} ${symbol}`} in the hold`;
}

// The product whose input the hold has most of (the refinery's first product on a tie).
function mostHeld(ship: Ship, products: ReadonlyArray<RefineProduct>): RefineProduct | undefined {
  return products.reduce<RefineProduct | undefined>(
    (best, product) =>
      best === undefined || heldInput(ship, product).units > heldInput(ship, best).units
        ? product
        : best,
    undefined,
  );
}

// Refine into one of the refinery's products. The API doesn't publish what a refine consumes, so
// each product shows the hold's units of its input and the server's message says when that's
// too few. The hold and cooldown follow the response; what was consumed and produced is
// announced.
export function RefineAction({ ship, block, cooldownLabel }: RefineActionProps): ReactElement {
  const { symbol: shipSymbol } = ship;

  const products = useMemo(() => refineProducts(ship), [ship]);

  const [chosen, setChosen] = useState<RefineProduct | undefined>(undefined);

  const [result, setResult] = useState<string | undefined>(undefined);

  const product = chosen ?? mostHeld(ship, products);

  const refine = useShipMutation(shipSymbol, shipRefineMutation());

  const { mutate } = refine;

  const run = useCallback(() => {
    if (product === undefined) {
      return;
    }

    mutate(
      { path: { shipSymbol }, body: { produce: product } },
      {
        onSuccess: ({ data }) => {
          setResult(`Refined ${listTrades(data.consumed)} into ${listTrades(data.produced)}`);
        },
      },
    );
  }, [mutate, product, shipSymbol]);

  const items = useMemo(
    () => products.map((value) => ({ value, label: productLabel(ship, value) })),
    [products, ship],
  );

  const pick = useCallback(
    (next: string | null) => {
      setChosen(products.find((value) => value === next));
    },
    [products],
  );

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-start gap-2">
        <Select items={items} value={product ?? null} onValueChange={pick}>
          <SelectTrigger aria-label="Refine into" className="max-w-72">
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <ActionButton
          disabled={block !== undefined}
          pending={refine.isPending}
          errorMessage={refine.errorMessage}
          reason={block}
          onClick={run}
        >
          {cooldownLabel === "" ? "Refine" : `Refine (${cooldownLabel})`}
        </ActionButton>
      </div>

      <p className="text-muted-foreground max-w-72 text-xs">{CONSUMPTION_NOTE}</p>

      <output className="text-muted-foreground text-xs">{result ?? ""}</output>
    </div>
  );
}
