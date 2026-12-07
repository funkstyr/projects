import { skipToken, useQuery } from "@tanstack/react-query";

import { getStatusOptions } from "@projects/spacetraders-api/query";
import type { GetStatusResponse } from "@projects/spacetraders-api/query";

import { SILENT } from "../ui/public-query";

const STALE_MS = 5 * 60 * 1000;

type ServerStatus = {
  resetDate: string | undefined;
  nextReset: string | undefined;
  leaderboards: GetStatusResponse["leaderboards"] | undefined;
};

export function useServerStatus(): ServerStatus {
  const options = getStatusOptions();

  const { data } = useQuery({
    queryKey: options.queryKey,
    queryFn: options.queryFn ?? skipToken,
    staleTime: STALE_MS,
    meta: SILENT,
  });

  return {
    resetDate: data?.resetDate,
    nextReset: data?.serverResets.next,
    leaderboards: data?.leaderboards,
  };
}
