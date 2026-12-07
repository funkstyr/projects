import { useEffect, useRef } from "react";

import { defaultSessionStore, recordCredits } from "../session/session-store";

// Records one credit sample per agent fetch: when the query's data timestamp moves, not on every render.
export function useRecordCredits(
  agentSymbol: string | undefined,
  credits: number | undefined,
  dataUpdatedAt: number,
): void {
  const recordedAt = useRef(0);

  useEffect(() => {
    if (agentSymbol === undefined || credits === undefined || dataUpdatedAt === 0) {
      return;
    }

    if (recordedAt.current === dataUpdatedAt) {
      return;
    }

    recordedAt.current = dataUpdatedAt;
    recordCredits(defaultSessionStore(), { agentSymbol, credits }, new Date(dataUpdatedAt));
  }, [agentSymbol, credits, dataUpdatedAt]);
}
