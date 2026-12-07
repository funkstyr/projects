import { useCallback, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";

import { Button } from "@projects/core-ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@projects/core-ui/card";
import { Field, FieldError, FieldLabel } from "@projects/core-ui/field";
import { Input } from "@projects/core-ui/input";
import { PasswordInput } from "@projects/core-ui/password-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";
import type { FactionSymbol } from "@projects/spacetraders-api/query";

import {
  DEFAULT_FACTION,
  FACTIONS,
  connectWithAgentToken,
  isValidCallsign,
  registerWithAccountToken,
} from "./connect-agent";
import { defaultSessionStore, forgetAccount, saveAgent, setAccountToken } from "./session-store";
import type { AgentRow } from "./session-store";
import { useSession } from "./use-session";

const FACTION_ITEMS = FACTIONS.map((faction) => ({ value: faction, label: faction }));
const CALLSIGN_ERROR = "A callsign is 3 to 14 characters: A-Z, 0-9, - and _";

type Props = { onConnected?: (agent: AgentRow) => void };

export function ConnectScreen({ onConnected }: Props): ReactElement {
  const { account } = useSession();

  const [agentToken, setAgentToken] = useState("");
  const [accountToken, setAccountTokenInput] = useState<string | undefined>(undefined);
  const [callsign, setCallsign] = useState("");
  const [faction, setFaction] = useState<FactionSymbol>(DEFAULT_FACTION);
  const [agentError, setAgentError] = useState<string | undefined>(undefined);
  const [registerError, setRegisterError] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  const accountValue = accountToken ?? account?.token ?? "";

  const connect = useCallback(
    (event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();
      setAgentError(undefined);
      setBusy(true);

      const run = async (): Promise<void> => {
        const result = await connectWithAgentToken(agentToken.trim());

        setBusy(false);

        if (!result.ok) {
          setAgentError(result.message);

          return;
        }

        saveAgent(defaultSessionStore(), result.agent);
        onConnected?.(result.agent);
      };

      void run();
    },
    [agentToken, onConnected],
  );

  const registerNew = useCallback(
    (event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();
      setRegisterError(undefined);

      const token = accountValue.trim();
      const symbol = callsign.trim().toUpperCase();

      if (!isValidCallsign(symbol)) {
        setRegisterError(CALLSIGN_ERROR);

        return;
      }

      setBusy(true);

      const run = async (): Promise<void> => {
        const result = await registerWithAccountToken(token, symbol, faction);

        setBusy(false);

        if (!result.ok) {
          setRegisterError(result.message);

          return;
        }

        const store = defaultSessionStore();

        setAccountToken(store, token);
        saveAgent(store, result.agent);
        onConnected?.(result.agent);
      };

      void run();
    },
    [accountValue, callsign, faction, onConnected],
  );

  const forgetStoredAccount = useCallback(() => {
    forgetAccount(defaultSessionStore());
    setAccountTokenInput("");
  }, []);

  const pickFaction = useCallback((value: FactionSymbol | null) => {
    if (value !== null) {
      setFaction(value);
    }
  }, []);

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
      <Card>
        <CardHeader>
          <CardTitle>Use an agent token</CardTitle>

          <CardDescription>Paste the token of an agent you already registered.</CardDescription>
        </CardHeader>

        <CardContent>
          <form className="grid gap-3" onSubmit={connect}>
            <Field name="agentToken" invalid={agentError !== undefined}>
              <FieldLabel>Agent token</FieldLabel>

              <PasswordInput value={agentToken} onValueChange={setAgentToken} />

              {agentError === undefined ? null : <FieldError match>{agentError}</FieldError>}
            </Field>

            <Button type="submit" disabled={busy || agentToken.trim() === ""}>
              Connect
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Register a new agent</CardTitle>

          <CardDescription>Needs the account token from your SpaceTraders account.</CardDescription>
        </CardHeader>

        <CardContent>
          <form className="grid gap-3" onSubmit={registerNew}>
            <Field name="accountToken">
              <FieldLabel>Account token</FieldLabel>

              <div className="flex gap-2">
                <PasswordInput value={accountValue} onValueChange={setAccountTokenInput} />

                {account === undefined ? null : (
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Forget account token"
                    onClick={forgetStoredAccount}
                  >
                    Forget
                  </Button>
                )}
              </div>
            </Field>

            <Field name="callsign" invalid={registerError !== undefined}>
              <FieldLabel>Callsign</FieldLabel>

              <Input value={callsign} onValueChange={setCallsign} maxLength={14} />

              {registerError === undefined ? null : <FieldError match>{registerError}</FieldError>}
            </Field>

            <Select items={FACTION_ITEMS} value={faction} onValueChange={pickFaction}>
              <SelectTrigger aria-label="Faction">
                <SelectValue />
              </SelectTrigger>

              <SelectContent>
                {FACTION_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button type="submit" disabled={busy || accountValue.trim() === ""}>
              Register
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
