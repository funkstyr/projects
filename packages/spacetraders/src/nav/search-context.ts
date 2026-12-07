import { createContext } from "react";
import type { Context } from "react";

// A query-param value as tables write it: text, or a number (a page). Hosts drop anything else
// their router parsed (arrays, objects, booleans) before passing the search in.
export type SearchValue = string | number;

// The current route's query params.
export type SearchParams = Readonly<Record<string, SearchValue>>;

// Keys to set; a key set to undefined is removed from the URL.
export type SearchPatch = Readonly<Record<string, SearchValue | undefined>>;

// Typing replaces the history entry; a deliberate step (a chip, a page) may push one.
export type SetSearch = (patch: SearchPatch, options: { replace: boolean }) => void;

export type SearchStore = { search: SearchParams; setSearch: SetSearch };

// The host's query-param seam (the package imports no router). Null until a provider supplies
// one: tables then keep their state in memory.
export const SearchContext: Context<SearchStore | null> = createContext<SearchStore | null>(null);

// The search after a patch: hosts apply it to their router's current search.
export function applySearchPatch(search: SearchParams, patch: SearchPatch): SearchParams {
  const changes = Object.entries(patch);

  if (changes.length === 0) {
    return search;
  }

  const kept = Object.entries(search).filter(([key]) => !Object.hasOwn(patch, key));

  const set = changes.flatMap(([key, value]) =>
    value === undefined ? [] : [[key, value] as const],
  );

  return Object.fromEntries([...kept, ...set]);
}
