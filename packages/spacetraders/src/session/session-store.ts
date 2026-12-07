import { type } from "arktype";
import type { Type } from "arktype";

import { perStorage } from "@projects/local-store/browser-storage";
import type { StorageApi } from "@projects/local-store/browser-storage";
import { createRowCollection, remove, upsert } from "@projects/local-store/row-collection";
import type { RowCollection } from "@projects/local-store/row-collection";

const ACCOUNT_ROW = "account";
const ACTIVE_ROW = "active";
const MAX_CREDIT_SAMPLES = 500;

// id is the agent symbol.
export type AgentRow = { id: string; token: string; resetDate: string; wiped: boolean };

export type AccountRow = { id: typeof ACCOUNT_ROW; token: string };

type ActiveRow = { id: typeof ACTIVE_ROW; agentSymbol: string };

// id is `<agentSymbol>|<ISO time>`, unique across agents.
export type CreditSample = { id: string; agentSymbol: string; credits: number };

const agentSchema: Type<AgentRow> = type({
  id: "string",
  token: "string",
  resetDate: "string",
  wiped: "boolean",
});

const accountSchema: Type<AccountRow> = type({ id: `'${ACCOUNT_ROW}'`, token: "string" });

const activeSchema: Type<ActiveRow> = type({ id: `'${ACTIVE_ROW}'`, agentSymbol: "string" });

const creditSchema: Type<CreditSample> = type({
  id: "string",
  agentSymbol: "string",
  credits: "number",
});

export type SessionStore = {
  account: RowCollection<AccountRow, typeof ACCOUNT_ROW>;
  agents: RowCollection<AgentRow, string>;
  active: RowCollection<ActiveRow, typeof ACTIVE_ROW>;
  credits: RowCollection<CreditSample, string>;
};

export function createSessionStore(storage: StorageApi): SessionStore {
  return {
    account: createRowCollection<AccountRow, typeof ACCOUNT_ROW>({
      storageKey: "spacetraders:account",
      storage,
      schema: accountSchema,
    }),
    agents: createRowCollection<AgentRow, string>({
      storageKey: "spacetraders:agents",
      storage,
      schema: agentSchema,
    }),
    active: createRowCollection<ActiveRow, typeof ACTIVE_ROW>({
      storageKey: "spacetraders:active",
      storage,
      schema: activeSchema,
    }),
    credits: createRowCollection<CreditSample, string>({
      storageKey: "spacetraders:credits",
      storage,
      schema: creditSchema,
    }),
  };
}

export const defaultSessionStore: () => SessionStore = perStorage(createSessionStore);

export function activeAgent(store: SessionStore): AgentRow | undefined {
  const symbol = store.active.get(ACTIVE_ROW)?.agentSymbol;

  return symbol === undefined ? undefined : store.agents.get(symbol);
}

export function setActive(store: SessionStore, symbol: string): void {
  upsert(store.active, { id: ACTIVE_ROW, agentSymbol: symbol });
}

// No agent is active; every saved agent stays saved (to be switched back to).
export function clearActive(store: SessionStore): void {
  remove(store.active, ACTIVE_ROW);
}

// Stores the agent and makes it the active one.
export function saveAgent(store: SessionStore, row: AgentRow): void {
  upsert(store.agents, row);
  setActive(store, row.id);
}

export function forgetAgent(store: SessionStore, symbol: string): void {
  remove(store.agents, symbol);

  for (const sample of store.credits.toArray) {
    if (sample.agentSymbol === symbol) {
      store.credits.delete(sample.id);
    }
  }

  if (store.active.get(ACTIVE_ROW)?.agentSymbol === symbol) {
    remove(store.active, ACTIVE_ROW);
  }
}

export function setAccountToken(store: SessionStore, token: string): void {
  upsert(store.account, { id: ACCOUNT_ROW, token });
}

export function forgetAccount(store: SessionStore): void {
  remove(store.account, ACCOUNT_ROW);
}

export function markWiped(store: SessionStore, symbol: string): void {
  const row = store.agents.get(symbol);

  if (row !== undefined) {
    upsert(store.agents, { ...row, wiped: true });
  }
}

// Appends a sample, then drops the agent's oldest beyond the newest 500.
export function recordCredits(
  store: SessionStore,
  sample: Omit<CreditSample, "id">,
  now: Date,
): void {
  upsert(store.credits, { ...sample, id: `${sample.agentSymbol}|${now.toISOString()}` });

  const mine = store.credits.toArray
    .filter((row) => row.agentSymbol === sample.agentSymbol)
    .toSorted((a, b) =>
      a.id.slice(a.agentSymbol.length).localeCompare(b.id.slice(b.agentSymbol.length)),
    );

  for (const old of mine.slice(0, Math.max(0, mine.length - MAX_CREDIT_SAMPLES))) {
    store.credits.delete(old.id);
  }
}
