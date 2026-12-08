import { useQuery } from "@tanstack/react-query";

import { getMyAgentOptions } from "@projects/spacetraders-api/query";

import { myQuery } from "../session/reset";
import { systemOfWaypoint } from "./system-of-waypoint";

// The active agent's HQ system, for a host's sub-navigation; undefined until /my/agent answers.
export function useHqSystem(): string | undefined {
  const { data } = useQuery(myQuery(getMyAgentOptions()));

  const hq = data?.data.headquarters;

  return hq === undefined ? undefined : systemOfWaypoint(hq);
}
