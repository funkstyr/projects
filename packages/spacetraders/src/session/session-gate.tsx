import { useCallback } from "react";
import type { ReactElement, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { getMyAgentOptions } from "@projects/spacetraders-api/query";

import { ConnectScreen } from "./connect-screen";
import { agentState, myQuery } from "./reset";
import { useServerStatus } from "./use-server-status";
import { useForget, useSession } from "./use-session";

export function SessionGate({ children }: { children: ReactNode }): ReactElement {
  const { agent } = useSession();
  const { resetDate } = useServerStatus();
  const forget = useForget();

  const { error } = useQuery(myQuery(getMyAgentOptions(), { enabled: agent !== undefined }));

  const registerAnother = useCallback(() => {
    if (agent !== undefined) {
      forget(agent.id);
    }
  }, [agent, forget]);

  const state = agentState(agent, resetDate, error);

  // A server reset date past the agent's names the reset; a 401 alone doesn't say which.
  const reset =
    agent !== undefined && resetDate !== undefined && resetDate > agent.resetDate
      ? `the ${resetDate} reset`
      : "the last reset";

  if (agent === undefined || state === "none") {
    return <ConnectScreen />;
  }

  if (state === "wiped") {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-3 p-4">
        <p role="alert">
          Your agent {agent.id} was wiped in {reset}.
        </p>

        <Button type="button" onClick={registerAnother}>
          Register a new agent
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
