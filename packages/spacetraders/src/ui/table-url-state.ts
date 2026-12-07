import type { SearchParams, SearchPatch, SearchValue } from "../nav/search-context";

export type TableSort = { id: string; desc: boolean };

// One table's state in the URL, under `<prefix>.<key>`: q (search), sort (`id` or `-id` when
// descending), page (from 1; absent on page 1), and one key per facet (values joined by commas).
export type TableUrlState = {
  query: string;
  facets: Readonly<Record<string, ReadonlyArray<string>>>;
  sort: TableSort | null;
  page: number;
};

type TableKeys = { facetIds: ReadonlyArray<string>; sortIds: ReadonlyArray<string> };

// The router parses `?x=42` as a number: a value is its text either way.
function textOf(value: SearchValue | undefined): string | undefined {
  return value === undefined ? undefined : String(value);
}

function readPage(value: SearchValue | undefined): number {
  const page = Number(textOf(value));

  return Number.isInteger(page) && page >= 1 ? page : 1;
}

function readSort(
  value: SearchValue | undefined,
  sortIds: ReadonlyArray<string>,
): TableSort | null {
  const text = textOf(value);

  if (text === undefined) {
    return null;
  }

  const desc = text.startsWith("-");
  const id = desc ? text.slice(1) : text;

  return sortIds.includes(id) ? { id, desc } : null;
}

function readValues(value: SearchValue | undefined): ReadonlyArray<string> {
  const values = (textOf(value) ?? "").split(",").map((part) => part.trim());

  return [...new Set(values.filter((part) => part !== ""))];
}

// Defensive: unknown keys are ignored and bad values dropped (the URL is user input). Facet values
// are checked against the data by the table, which knows them.
export function readTableState(
  search: SearchParams,
  prefix: string,
  { facetIds, sortIds }: TableKeys,
): TableUrlState {
  const facets: Record<string, ReadonlyArray<string>> = {};

  for (const id of facetIds) {
    const values = readValues(search[`${prefix}.${id}`]);

    if (values.length > 0) {
      facets[id] = values;
    }
  }

  return {
    query: textOf(search[`${prefix}.q`]) ?? "",
    facets,
    sort: readSort(search[`${prefix}.sort`], sortIds),
    page: readPage(search[`${prefix}.page`]),
  };
}

// Every change but paging returns to page 1.
function firstPage(prefix: string): SearchPatch {
  return { [`${prefix}.page`]: undefined };
}

export function facetPatch(
  prefix: string,
  facetId: string,
  values: ReadonlyArray<string>,
): SearchPatch {
  return {
    [`${prefix}.${facetId}`]: values.length === 0 ? undefined : values.join(","),
    ...firstPage(prefix),
  };
}

export function queryPatch(prefix: string, query: string): SearchPatch {
  return { [`${prefix}.q`]: query === "" ? undefined : query, ...firstPage(prefix) };
}

export function sortPatch(prefix: string, sort: TableSort | null): SearchPatch {
  return {
    [`${prefix}.sort`]: sort === null ? undefined : `${sort.desc ? "-" : ""}${sort.id}`,
    ...firstPage(prefix),
  };
}

export function pagePatch(prefix: string, page: number): SearchPatch {
  return { [`${prefix}.page`]: page <= 1 ? undefined : page };
}

export function clearFiltersPatch(prefix: string, facetIds: ReadonlyArray<string>): SearchPatch {
  const keys = ["q", ...facetIds, "page"];

  return Object.fromEntries(keys.map((key) => [`${prefix}.${key}`, undefined]));
}
