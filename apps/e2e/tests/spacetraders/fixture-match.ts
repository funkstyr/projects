// One recorded exchange, as packages/spacetraders/fixtures/*.json store it (record-fixtures).
export type FixtureEntry = { method: string; path: string; status: number; body: unknown };

const API_PREFIX = "/v2";

// `GET /my/agent`, `GET /agents?page=1&limit=20`: the path after /v2, with its query.
function requestKey(method: string, url: URL): string {
  const path = url.pathname.startsWith(API_PREFIX)
    ? url.pathname.slice(API_PREFIX.length)
    : url.pathname;

  return `${method} ${path}${url.search}`;
}

const PAGING: ReadonlySet<string> = new Set(["page", "limit"]);

// A list's first page (`?page=1&limit=20`, any limit) or no query at all: what a fixture recorded
// without a query stands for. Page 2 or a filter must be recorded, so a wrong `page=` can't hide.
function isFirstPage(url: URL): boolean {
  const params = [...url.searchParams.keys()];

  return params.every((name) => PAGING.has(name)) && (url.searchParams.get("page") ?? "1") === "1";
}

// Mirrors fixtureFetch: method and path (query included), the last match wins. A fixture recorded
// without a query also answers its path's first page (isFirstPage).
export function findEntry(
  entries: ReadonlyArray<FixtureEntry>,
  method: string,
  url: URL,
): FixtureEntry | undefined {
  const key = requestKey(method, url);
  const exact = entries.findLast((entry) => `${entry.method} ${entry.path}` === key);

  if (exact !== undefined || !isFirstPage(url)) {
    return exact;
  }

  const bare = requestKey(method, new URL(url.pathname, url.origin));

  return entries.findLast(
    (entry) => !entry.path.includes("?") && `${entry.method} ${entry.path}` === bare,
  );
}
