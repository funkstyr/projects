import { useCallback, useRef, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { vi } from "vitest";

import type { Navigate, RenderLink } from "../nav/link-contexts";
import { applySearchPatch } from "../nav/search-context";
import type { SearchParams, SearchPatch } from "../nav/search-context";
import { SpaceTradersProvider } from "../session/spacetraders-provider";

const renderLink: RenderLink = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
);

const NO_SEARCH: SearchParams = {};

// Called with the search after each change and whether it replaced the history entry.
export type OnSearch = (search: SearchParams, options: { replace: boolean }) => void;

type Options = {
  retry?: number;
  retryDelay?: number;
  navigate?: Navigate;
  // The URL's query params at render (a fake of the host router's search).
  search?: SearchParams;
  onSearch?: OnSearch;
};

type HostProps = {
  fetchImpl: typeof fetch;
  navigate: Navigate;
  initialSearch: SearchParams;
  onSearch: OnSearch | undefined;
  children: ReactNode;
};

// The host's side of the provider, with the router's search kept in memory.
function TestHost({
  fetchImpl,
  navigate,
  initialSearch,
  onSearch,
  children,
}: HostProps): ReactElement {
  const [search, setSearchState] = useState(initialSearch);

  // The latest search, so consecutive patches in one event build on each other.
  const latest = useRef(initialSearch);

  const setSearch = useCallback(
    (patch: SearchPatch, options: { replace: boolean }) => {
      const next = applySearchPatch(latest.current, patch);

      latest.current = next;
      setSearchState(next);
      onSearch?.(next, options);
    },
    [onSearch],
  );

  return (
    <SpaceTradersProvider
      fetch={fetchImpl}
      renderLink={renderLink}
      navigate={navigate}
      search={search}
      setSearch={setSearch}
    >
      {children}
    </SpaceTradersProvider>
  );
}

// A fresh QueryClient per test; test/setup.ts empties the DOM and the session store after each one.
export function renderSt(
  ui: ReactNode,
  fetchImpl: typeof fetch,
  { navigate = vi.fn<Navigate>(), search = NO_SEARCH, onSearch, ...queries }: Options = {},
): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, ...queries } } });

  render(
    <QueryClientProvider client={client}>
      <TestHost
        fetchImpl={fetchImpl}
        navigate={navigate}
        initialSearch={search}
        onSearch={onSearch}
      >
        {ui}
      </TestHost>
    </QueryClientProvider>,
  );

  return client;
}
