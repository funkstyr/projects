import { useCallback } from "react";
import type { ReactElement } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@projects/core-ui/card";

import { useStNavigate } from "../nav/link-context";
import { ConnectScreen } from "../session/connect-screen";
import { isWiped } from "../session/reset";
import { useServerStatus } from "../session/use-server-status";
import { useActivateAgent, useDisconnect, useForget, useSession } from "../session/use-session";
import { SavedAgentRow } from "./saved-agent-row";

// Only the end of a token is ever shown, to tell tokens apart.
const TOKEN_TAIL = 4;

// The saved agents (switch, disconnect, forget), the account token, and the Connect forms to add
// another. Reads only the session store and the public server status: it works with no agent
// active, or a wiped one, and never asks /my/*.
export function AccountScreen(): ReactElement {
  const { account, agent, agents } = useSession();
  const { resetDate } = useServerStatus();

  const activate = useActivateAgent();

  const forget = useForget();

  const disconnect = useDisconnect();

  const navigate = useStNavigate();

  const switchTo = useCallback(
    (symbol: string) => {
      activate(symbol);
      navigate({ to: "overview" });
    },
    [activate, navigate],
  );

  const openOverview = useCallback(() => navigate({ to: "overview" }), [navigate]);

  const sorted = agents.toSorted((a, b) => a.id.localeCompare(b.id));

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Account</h1>

      <Card>
        <CardHeader>
          <CardTitle>Saved agents</CardTitle>

          <CardDescription>Agents whose tokens this browser keeps.</CardDescription>
        </CardHeader>

        <CardContent>
          {sorted.length === 0 ? (
            <p className="text-muted-foreground text-sm">No agents saved yet.</p>
          ) : (
            <ul aria-label="Saved agents">
              {sorted.map((row) => (
                <SavedAgentRow
                  key={row.id}
                  agent={row}
                  active={row.id === agent?.id}
                  wiped={isWiped(row, resetDate)}
                  onSwitch={switchTo}
                  onForget={forget}
                  onDisconnect={disconnect}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account token</CardTitle>

          <CardDescription>
            {account === undefined
              ? "No account token is saved."
              : `An account token is saved (ends in …${account.token.slice(-TOKEN_TAIL)}).`}
          </CardDescription>
        </CardHeader>
      </Card>

      <section aria-labelledby="add-agent" className="flex flex-col gap-2">
        <h2 id="add-agent" className="font-medium">
          Add another agent
        </h2>

        <ConnectScreen onConnected={openOverview} />
      </section>
    </div>
  );
}
