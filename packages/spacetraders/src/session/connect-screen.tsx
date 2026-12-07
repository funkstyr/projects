import { useCallback, useState } from "react";
import type { ReactElement, SyntheticEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";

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

import { connectAgent } from "./activate-agent";
import {
  DEFAULT_FACTION,
  FACTIONS,
  connectWithAgentToken,
  isValidCallsign,
  registerWithAccountToken,
} from "./connect-agent";
import { defaultSessionStore, forgetAccount, setAccountToken } from "./session-store";
import type { AgentRow } from "./session-store";
import { useSession } from "./use-session";

const FACTION_ITEMS = FACTIONS.map((faction) => ({ value: faction, label: faction }));

// Only the end of a saved token is shown, to tell tokens apart.
const TOKEN_TAIL = 4;

// Where a player signs in to SpaceTraders and copies their account token.
const ACCOUNT_TOKEN_URL = "https://my.spacetraders.io/";

const CALLSIGN_ERROR = "A callsign is 3 to 14 characters: A-Z, 0-9, - and _";

type Props = { onConnected?: (agent: AgentRow) => void };

// A register failure: about the callsign (shown on that field) or the request as a whole.
type RegisterError = { message: string; callsign: boolean };

export function ConnectScreen({ onConnected }: Props): ReactElement {
  const { account } = useSession();

  const client = useQueryClient();

  const [agentToken, setAgentToken] = useState("");
  const [accountToken, setAccountTokenInput] = useState("");
  const [callsign, setCallsign] = useState("");
  const [faction, setFaction] = useState<FactionSymbol>(DEFAULT_FACTION);
  const [agentError, setAgentError] = useState<string | undefined>(undefined);
  const [registerError, setRegisterError] = useState<RegisterError | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  // A saved account token is used as is, never put back in a field.
  const accountValue = account?.token ?? accountToken;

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

        connectAgent(defaultSessionStore(), client, result.agent);
        onConnected?.(result.agent);
      };

      void run();
    },
    [agentToken, client, onConnected],
  );

  const registerNew = useCallback(
    (event: SyntheticEvent<HTMLFormElement>) => {
      event.preventDefault();
      setRegisterError(undefined);

      const token = accountValue.trim();
      const symbol = callsign.trim().toUpperCase();

      if (!isValidCallsign(symbol)) {
        setRegisterError({ message: CALLSIGN_ERROR, callsign: true });

        return;
      }

      setBusy(true);

      const run = async (): Promise<void> => {
        const result = await registerWithAccountToken(token, symbol, faction);

        setBusy(false);

        if (!result.ok) {
          setRegisterError({ message: result.message, callsign: result.callsign });

          return;
        }

        const store = defaultSessionStore();

        setAccountToken(store, token);
        connectAgent(store, client, result.agent);
        onConnected?.(result.agent);
      };

      void run();
    },
    [accountValue, callsign, client, faction, onConnected],
  );

  const forgetStoredAccount = useCallback(() => {
    forgetAccount(defaultSessionStore());
    setAccountTokenInput("");
  }, []);

  const callsignError = registerError?.callsign === true ? registerError.message : undefined;
  const formError = registerError?.callsign === false ? registerError.message : undefined;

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

          <CardDescription>
            Needs the account token from your SpaceTraders account.{" "}
            <a
              href={ACCOUNT_TOKEN_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-foreground underline underline-offset-2"
            >
              Get an account token
            </a>
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form className="grid gap-3" onSubmit={registerNew}>
            {account === undefined ? (
              <Field name="accountToken">
                <FieldLabel>Account token</FieldLabel>

                <PasswordInput value={accountToken} onValueChange={setAccountTokenInput} />
              </Field>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  {`Using the saved account token (ends in …${account.token.slice(-TOKEN_TAIL)}).`}
                </p>

                <Button
                  type="button"
                  variant="outline"
                  className="pointer-coarse:min-h-11"
                  aria-label="Forget account token"
                  onClick={forgetStoredAccount}
                >
                  Forget
                </Button>
              </div>
            )}

            <Field name="callsign" invalid={callsignError !== undefined}>
              <FieldLabel>Callsign</FieldLabel>

              <Input value={callsign} onValueChange={setCallsign} maxLength={14} />

              {callsignError === undefined ? null : <FieldError match>{callsignError}</FieldError>}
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

            {formError === undefined ? null : (
              <p role="alert" className="text-destructive text-sm">
                {formError}
              </p>
            )}

            <Button type="submit" disabled={busy || accountValue.trim() === ""}>
              Register
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
