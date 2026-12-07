import { skipToken } from "@tanstack/react-query";

// A generated public `*Options()` result for useQuery: its optional queryFn becomes skipToken,
// which satisfies exactOptionalPropertyTypes. /my/* queries use myQuery instead.
export function publicQuery<const T extends { queryFn?: unknown }>(options: T) {
  return { ...options, queryFn: options.queryFn ?? skipToken };
}
