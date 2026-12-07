import type { QueryMeta } from "@tanstack/react-query";

type MetaQuery = { meta?: QueryMeta | undefined };

// A query marked `meta: { silent: true }` shows its own error (SpaceTraders' /my/* queries show a
// 401 as the wiped-agent notice), so the app-wide error toast skips it.
export function isSilentQuery(query: MetaQuery): boolean {
  return query.meta?.["silent"] === true;
}

// Wraps a QueryCache onError so it only runs for queries that aren't silent.
export function unlessSilent<E, Q extends MetaQuery>(
  handler: (error: E, query: Q) => void,
): (error: E, query: Q) => void {
  return (error, query) => {
    if (isSilentQuery(query)) {
      return;
    }

    handler(error, query);
  };
}
