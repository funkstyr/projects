import { apiErrorCode } from "@projects/spacetraders-api/query";

import type { AgentRow } from "./session-store";

const UNAUTHORIZED = 401;
const MAX_RETRIES = 2;

type ApiError = Parameters<typeof apiErrorCode>[0];

export type AgentState = "none" | "active" | "wiped";

// A weekly reset invalidates every token: the server's resetDate moves past the
// agent's, or /my/agent answers 401. Other errors (500, offline) are transient.
export function agentState(
  agent: AgentRow | undefined,
  serverResetDate: string | undefined,
  myAgentError: ApiError,
): AgentState {
  if (agent === undefined) {
    return "none";
  }

  if (agent.wiped) {
    return "wiped";
  }

  if (serverResetDate !== undefined && serverResetDate > agent.resetDate) {
    return "wiped";
  }

  if (apiErrorCode(myAgentError) === UNAUTHORIZED) {
    return "wiped";
  }

  return "active";
}

export function retryUnlessUnauthorized(failureCount: number, error: ApiError): boolean {
  return apiErrorCode(error) !== UNAUTHORIZED && failureCount < MAX_RETRIES;
}

// Defaults for /my/* queries: no retry on 401, and `silent` so the app-wide
// QueryCache onError skips its toast (a 401 is shown as the wiped state).
export function myQuery<T extends object>(
  options: T,
): T & { retry: typeof retryUnlessUnauthorized; meta: { silent: true } } {
  return { ...options, retry: retryUnlessUnauthorized, meta: { silent: true } };
}
