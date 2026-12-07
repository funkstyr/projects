import { useCallback } from "react";
import type { ReactElement, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

import { Button } from "@projects/core-ui/button";
import { buttonVariants } from "@projects/core-ui/button-variants";
import { cn } from "@projects/core-ui/utils";
import { getMyAgentOptions } from "@projects/spacetraders-api/query";

import { StLink } from "../nav/link-context";
import { ConnectScreen } from "./connect-screen";
import { agentState, isWiped, myQuery, switchableAgents } from "./reset";
import { useServerStatus } from "./use-server-status";
import { useForget, useSession } from "./use-session";

// Coarse pointers (phones) get a 44px tap target.
const SWITCH_CLASS = cn(buttonVariants({ variant: "outline" }), "pointer-coarse:min-h-11");

const ACCOUNT_PATH = { to: "account" } as const;

type GateProps = {
  children: ReactNode;
  // Rendered in place of the Connect screen or the wiped notice (the Account screen, which
  // manages agents without one being active).
  ungated?: ReactNode;
};

function SwitchAgentLink(): ReactElement {
  return (
    <StLink path={ACCOUNT_PATH} className={SWITCH_CLASS}>
      Switch agent
    </StLink>
  );
}

export function SessionGate({ children, ungated }: GateProps): ReactElement {
  const { agent, agents } = useSession();
  const { resetDate } = useServerStatus();
  const forget = useForget();

  // A wiped agent's token is dead: asking /my/agent with it would only draw another 401.
  const { error } = useQuery(
    myQuery(getMyAgentOptions(), {
      enabled: agent !== undefined && !isWiped(agent, resetDate),
    }),
  );

  const registerAnother = useCallback(() => {
    if (agent !== undefined) {
      forget(agent.id);
    }
  }, [agent, forget]);

  const state = agentState(agent, resetDate, error);

  const canSwitch = switchableAgents(agents, agent?.id, resetDate).length > 0;

  if (state !== "active" && ungated !== undefined) {
    return <>{ungated}</>;
  }

  // A server reset date past the agent's names the reset; a 401 alone doesn't say which.
  const reset =
    agent !== undefined && resetDate !== undefined && resetDate > agent.resetDate
      ? `the ${resetDate} reset`
      : "the last reset";

  if (agent === undefined || state === "none") {
    return (
      <>
        {canSwitch ? (
          <div className="mx-auto flex w-full max-w-md flex-col gap-2 px-4 pt-4">
            <p className="text-muted-foreground text-sm">Or go back to a saved agent.</p>

            <SwitchAgentLink />
          </div>
        ) : null}

        <ConnectScreen />
      </>
    );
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

        {canSwitch ? <SwitchAgentLink /> : null}
      </div>
    );
  }

  return <>{children}</>;
}
