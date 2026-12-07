import type { Query, QueryClient } from "@tanstack/react-query";

import { isSpaceTradersQueryKey } from "@projects/spacetraders-api/query";

import { activeAgent, clearActive, forgetAgent, saveAgent, setActive } from "./session-store";
import type { AgentRow, SessionStore } from "./session-store";

const predicate = (query: Query): boolean => isSpaceTradersQueryKey(query.queryKey);

// Cached responses belong to one agent's token: drop them (and only them) on a switch.
function clearSpaceTradersQueries(client: QueryClient): void {
  // removeQueries alone leaves an in-flight fetch running on the orphaned Query.
  void client.cancelQueries({ predicate });
  client.removeQueries({ predicate });
}

export function activateAgent(store: SessionStore, client: QueryClient, symbol: string): void {
  clearSpaceTradersQueries(client);
  setActive(store, symbol);
}

// The cache belongs to the active agent: forgetting another one leaves it alone.
export function forgetAgentAndCache(
  store: SessionStore,
  client: QueryClient,
  symbol: string,
): void {
  if (activeAgent(store)?.id === symbol) {
    clearSpaceTradersQueries(client);
  }

  forgetAgent(store, symbol);
}

// A newly connected agent becomes the active one: the previous agent's responses go first.
export function connectAgent(store: SessionStore, client: QueryClient, row: AgentRow): void {
  clearSpaceTradersQueries(client);
  saveAgent(store, row);
}

// The active agent stays saved; the session falls back to the Connect screen.
export function disconnectAgent(store: SessionStore, client: QueryClient): void {
  clearSpaceTradersQueries(client);
  clearActive(store);
}
