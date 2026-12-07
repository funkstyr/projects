import {
  apiErrorCode,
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

// Register failures about the symbol itself: an agent already has it (4109), it is reserved
// (4110) or claimed (4111), or the request's validation (422) refused it.
const CALLSIGN_CODES: ReadonlySet<number> = new Set([4109, 4110, 4111, 422]);

export function isValidCallsign(callsign: string): boolean {
  return CALLSIGN.test(callsign);
}

// A failure is about the callsign (shown on that field) or the request as a whole.
export type ConnectResult =
  | { ok: true; agent: AgentRow }
  | { ok: false; message: string; callsign: boolean };

// Runs one connect attempt; a thrown API error becomes a message for the form.
async function attempt(run: () => Promise<AgentRow>): Promise<ConnectResult> {
  try {
    return { ok: true, agent: await run() };
  } catch (error) {
    // The SDK throws a SpaceTradersApiError; anything else (offline) is an Error or unknown.
    if (!(error instanceof Error)) {
      return { ok: false, message: apiErrorMessage(undefined), callsign: false };
    }

    if (apiErrorStatus(error) === UNAUTHORIZED) {
      return { ok: false, message: "That token was not accepted", callsign: false };
    }

    const code = apiErrorCode(error);

    return {
      ok: false,
      message: apiErrorMessage(error),
      callsign: code !== undefined && CALLSIGN_CODES.has(code),
    };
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
