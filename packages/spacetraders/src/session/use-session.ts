import { useCallback } from "react";
import { useLiveQuery } from "@tanstack/react-db";
import { useQueryClient } from "@tanstack/react-query";

import { activateAgent, disconnectAgent, forgetAgentAndCache } from "./activate-agent";
import { defaultSessionStore } from "./session-store";
import type { AccountRow, AgentRow } from "./session-store";

type Session = { account?: AccountRow; agent?: AgentRow; agents: Array<AgentRow> };

export function useSession(): Session {
  const store = defaultSessionStore();

  const { data: accounts } = useLiveQuery(() => store.account, [store]);

  const { data: agents } = useLiveQuery(() => store.agents, [store]);

  const { data: active } = useLiveQuery(() => store.active, [store]);

  const rows = agents ?? [];
  const account = accounts?.[0];
  const symbol = active?.[0]?.agentSymbol;
  const agent = rows.find((row) => row.id === symbol);

  const session: Session = { agents: rows };

  if (account !== undefined) {
    session.account = account;
  }

  if (agent !== undefined) {
    session.agent = agent;
  }

  return session;
}

export function useActivateAgent(): (symbol: string) => void {
  const client = useQueryClient();

  return useCallback(
    (symbol: string) => {
      activateAgent(defaultSessionStore(), client, symbol);
    },
    [client],
  );
}

export function useForget(): (symbol: string) => void {
  const client = useQueryClient();

  return useCallback(
    (symbol: string) => {
      forgetAgentAndCache(defaultSessionStore(), client, symbol);
    },
    [client],
  );
}

export function useDisconnect(): () => void {
  const client = useQueryClient();

  return useCallback(() => {
    disconnectAgent(defaultSessionStore(), client);
  }, [client]);
}
