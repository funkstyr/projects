import type { QueryClient } from "@tanstack/react-query";

import { isSpaceTradersQueryKey } from "@projects/spacetraders-api/query";

import { forgetAgent, setActive } from "./session-store";
import type { SessionStore } from "./session-store";

// Cached responses belong to one agent's token: drop them (and only them) on a switch.
function clearSpaceTradersQueries(client: QueryClient): void {
  client.removeQueries({ predicate: (query) => isSpaceTradersQueryKey(query.queryKey) });
}

export function activateAgent(store: SessionStore, client: QueryClient, symbol: string): void {
  clearSpaceTradersQueries(client);
  setActive(store, symbol);
}

export function forgetAgentAndCache(
  store: SessionStore,
  client: QueryClient,
  symbol: string,
): void {
  clearSpaceTradersQueries(client);
  forgetAgent(store, symbol);
}
