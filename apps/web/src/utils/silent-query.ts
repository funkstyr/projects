import type { QueryMeta } from "@tanstack/react-query";

// A query marked `meta: { silent: true }` shows its own error (SpaceTraders' /my/* queries show a
// 401 as the wiped-agent notice), so the app-wide error toast skips it.
export function isSilentQuery(query: { meta?: QueryMeta | undefined }): boolean {
  return query.meta?.["silent"] === true;
}
