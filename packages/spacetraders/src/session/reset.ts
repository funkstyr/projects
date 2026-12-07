import { skipToken } from "@tanstack/react-query";

import { apiErrorStatus } from "@projects/spacetraders-api/query";

import type { AgentRow } from "./session-store";

const UNAUTHORIZED = 401;
const MAX_RETRIES = 2;

type ApiError = Parameters<typeof apiErrorStatus>[0];

export type AgentState = "none" | "active" | "wiped";

// A weekly reset invalidates every token: the server's resetDate moves past the
// agent's, or /my/agent answers HTTP 401 (the body's code is a 4xxx game code). Other errors (500, offline) are transient.
export function agentState(
  agent: AgentRow | undefined,
  serverResetDate: string | undefined,
  myAgentError: ApiError,
): AgentState {
  if (agent === undefined) {
    return "none";
  }

  if (isWiped(agent, serverResetDate)) {
    return "wiped";
  }

  if (apiErrorStatus(myAgentError) === UNAUTHORIZED) {
    return "wiped";
  }

  return "active";
}

// The server's reset (or a 401 already seen) invalidated the agent's token.
export function isWiped(agent: AgentRow, serverResetDate: string | undefined): boolean {
  return agent.wiped || (serverResetDate !== undefined && serverResetDate > agent.resetDate);
}

// Saved agents a player can switch to: not the active one, and not wiped.
export function switchableAgents(
  agents: ReadonlyArray<AgentRow>,
  activeSymbol: string | undefined,
  serverResetDate: string | undefined,
): Array<AgentRow> {
  return agents.filter((row) => row.id !== activeSymbol && !isWiped(row, serverResetDate));
}

export function retryUnlessUnauthorized(failureCount: number, error: ApiError): boolean {
  return apiErrorStatus(error) !== UNAUTHORIZED && failureCount < MAX_RETRIES;
}

// Defaults for /my/* queries, from a generated `*Options()` result: no retry on 401, and `silent`
// so the app-wide QueryCache onError skips its toast (a 401 is shown as the wiped state).
// A missing queryFn becomes skipToken, which satisfies exactOptionalPropertyTypes.
export function myQuery<const T extends { queryFn?: unknown }>(
  options: T,
  extras?: { enabled?: boolean },
) {
  return {
    ...options,
    ...extras,
    queryFn: options.queryFn ?? skipToken,
    retry: retryUnlessUnauthorized,
    meta: { silent: true } as const,
  };
}
