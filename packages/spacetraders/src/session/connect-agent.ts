import { type } from "arktype";

import {
  apiErrorMessage,
  apiErrorStatus,
  getMyAgent,
  getStatus,
  register,
} from "@projects/spacetraders-api/query";
import type { FactionSymbol } from "@projects/spacetraders-api/query";

import type { AgentRow } from "./session-store";

export const FACTIONS: ReadonlyArray<FactionSymbol> = [
  "COSMIC",
  "VOID",
  "GALACTIC",
  "QUANTUM",
  "DOMINION",
];

export const DEFAULT_FACTION: FactionSymbol = "COSMIC";

const CALLSIGN = /^[A-Z0-9_-]{3,14}$/;
const UNAUTHORIZED = 401;

export function isValidCallsign(callsign: string): boolean {
  return CALLSIGN.test(callsign);
}

const apiErrorSchema = type({
  "status?": "number",
  "error?": { "message?": "string", "code?": "number" },
});

export type ConnectResult = { ok: true; agent: AgentRow } | { ok: false; message: string };

// Runs one connect attempt; a thrown API error becomes a message for the form.
async function attempt(run: () => Promise<AgentRow>): Promise<ConnectResult> {
  try {
    return { ok: true, agent: await run() };
  } catch (error) {
    if (error instanceof Error) {
      return { ok: false, message: apiErrorMessage(error) };
    }

    const body = apiErrorSchema(error);

    if (body instanceof type.errors) {
      return { ok: false, message: apiErrorMessage(undefined) };
    }

    if (apiErrorStatus(body) === UNAUTHORIZED) {
      return { ok: false, message: "That token was not accepted" };
    }

    return { ok: false, message: apiErrorMessage(body) };
  }
}

// The wiped check compares this exact value with the agent's.
async function currentResetDate(): Promise<string> {
  const { data } = await getStatus();

  return data.resetDate;
}

export function connectWithAgentToken(token: string): Promise<ConnectResult> {
  return attempt(async () => {
    const [resetDate, { data }] = await Promise.all([
      currentResetDate(),
      getMyAgent({ auth: token }),
    ]);

    return { id: data.data.symbol, token, resetDate, wiped: false };
  });
}

// The account token is sent for this one call only.
export function registerWithAccountToken(
  accountToken: string,
  symbol: string,
  faction: FactionSymbol,
): Promise<ConnectResult> {
  return attempt(async () => {
    const [resetDate, { data }] = await Promise.all([
      currentResetDate(),
      register({ auth: accountToken, body: { symbol, faction } }),
    ]);

    return { id: data.data.agent.symbol, token: data.data.token, resetDate, wiped: false };
  });
}
