import { useMemo } from "react";
import type { ReactElement } from "react";

import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";
import { formatDeadline } from "../time/format-deadline";

type ChartedByProps = { agentSymbol: string; submittedOn: string | undefined };

// Who charted a waypoint (a link to the agent) and when, in local date and time.
export function ChartedBy({ agentSymbol, submittedOn }: ChartedByProps): ReactElement {
  const agentPath = useMemo((): StPath => ({ to: "agent", agentSymbol }), [agentSymbol]);

  return (
    <p className="text-muted-foreground text-xs">
      Charted by <StLink path={agentPath}>{agentSymbol}</StLink>
      {submittedOn === undefined ? null : ` on ${formatDeadline(submittedOn, { withTime: true })}`}
    </p>
  );
}
