import { useQuery } from "@tanstack/react-query";

import { getMyAgentOptions } from "@projects/spacetraders-api/query";

import { useKnowSystems } from "../galaxy/use-know-systems";
import { myQuery } from "../session/reset";
import { systemOfWaypoint } from "./system-of-waypoint";

// The active agent's HQ system, for a host's sub-navigation; undefined until /my/agent answers.
// Recorded as a known system (the sub-navigation is on every screen).
export function useHqSystem(): string | undefined {
  const { data } = useQuery(myQuery(getMyAgentOptions()));

  const hq = data?.data.headquarters;

  const system = hq === undefined ? undefined : systemOfWaypoint(hq);

  useKnowSystems(system === undefined ? [] : [system], "hq");

  return system;
}
