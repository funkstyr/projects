import { apiErrorStatus } from "@projects/spacetraders-api/query";

const NOT_FOUND = 404;
const MAX_RETRIES = 3;

type QueryError = Parameters<typeof apiErrorStatus>[0];

// A 404 is the API's answer (no such agent, no market here), not a failure to retry.
export function isNotFound(error: QueryError): boolean {
  return apiErrorStatus(error) === NOT_FOUND;
}

export function retryUnlessNotFound(failureCount: number, error: QueryError): boolean {
  return !isNotFound(error) && failureCount < MAX_RETRIES;
}
