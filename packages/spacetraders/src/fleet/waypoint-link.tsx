import { useMemo } from "react";
import type { ReactElement } from "react";

import { StLink } from "../nav/link-context";
import type { StPath } from "../nav/paths";

type WaypointLinkProps = { systemSymbol: string; waypointSymbol: string; className?: string };

export function WaypointLink({
  systemSymbol,
  waypointSymbol,
  className,
}: WaypointLinkProps): ReactElement {
  const path = useMemo(
    (): StPath => ({ to: "waypoint", systemSymbol, waypointSymbol }),
    [systemSymbol, waypointSymbol],
  );

  return className === undefined ? (
    <StLink path={path}>{waypointSymbol}</StLink>
  ) : (
    <StLink path={path} className={className}>
      {waypointSymbol}
    </StLink>
  );
}
