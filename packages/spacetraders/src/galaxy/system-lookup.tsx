import { useCallback, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { Field, FieldLabel } from "@projects/core-ui/field";
import { Input } from "@projects/core-ui/input";
import { apiErrorMessage, getSystemOptions } from "@projects/spacetraders-api/query";

import { isNotFound } from "../ui/not-found";
import { publicQuery, STATIC_STALE_MS } from "../ui/public-query";
import { defaultKnownSystems, knowSystems, systemsUnder } from "./known-systems";

type Outcome = { added: string; listed: boolean } | { failed: string } | undefined;

function addedText(symbol: string, listed: boolean): string {
  return listed ? `${symbol} is already listed.` : `Added ${symbol}.`;
}

function failure(error: Error, symbol: string): string {
  return isNotFound(error) ? `No system ${symbol}.` : apiErrorMessage(error);
}

// Look a system up by symbol: found, it joins the known systems (its details now cached for the
// table); not found, it says so.
export function SystemLookup({ resetDate }: { resetDate: string }): ReactElement {
  const client = useQueryClient();

  const [symbol, setSymbol] = useState("");

  const [pending, setPending] = useState(false);

  const [outcome, setOutcome] = useState<Outcome>(undefined);

  const submit = useCallback(
    (event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();

      const wanted = symbol.trim().toUpperCase();

      if (wanted === "") {
        return;
      }

      setPending(true);

      const run = async (): Promise<void> => {
        try {
          await client.query({
            ...publicQuery(getSystemOptions({ path: { systemSymbol: wanted } })),
            staleTime: STATIC_STALE_MS,
            retry: false,
          });

          const known = defaultKnownSystems();

          const listed = systemsUnder(known.systems.toArray, resetDate).some(
            (row) => row.id === wanted,
          );

          knowSystems(known, resetDate, [wanted], "lookup");
          setOutcome({ added: wanted, listed });
          setSymbol("");
        } catch (error) {
          if (!(error instanceof Error)) {
            throw error;
          }

          setOutcome({ failed: failure(error, wanted) });
        } finally {
          setPending(false);
        }
      };

      void run();
    },
    [client, resetDate, symbol],
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <Field name="systemSymbol">
        <FieldLabel>System symbol</FieldLabel>

        <div className="flex flex-wrap gap-2">
          <Input
            value={symbol}
            onValueChange={setSymbol}
            placeholder="X1-AB12"
            autoComplete="off"
            className="max-w-48 pointer-coarse:min-h-11"
          />

          <Button type="submit" size="sm" disabled={pending} className="pointer-coarse:min-h-11">
            Look up
          </Button>
        </div>
      </Field>

      {outcome !== undefined && "failed" in outcome ? (
        <p role="alert" className="text-destructive text-xs">
          {outcome.failed}
        </p>
      ) : null}

      <output className="text-muted-foreground text-xs">
        {outcome !== undefined && "added" in outcome
          ? addedText(outcome.added, outcome.listed)
          : ""}
      </output>
    </form>
  );
}
