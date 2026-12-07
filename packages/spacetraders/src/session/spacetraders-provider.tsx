import { useMemo, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { configureSpaceTraders, getStatusQueryKey } from "@projects/spacetraders-api/query";
import type { ConfigureOptions } from "@projects/spacetraders-api/query";

import { LinkContext, NavigateContext } from "../nav/link-contexts";
import type { Navigate, RenderLink } from "../nav/link-contexts";
import { SearchContext } from "../nav/search-context";
import type { SearchParams, SetSearch } from "../nav/search-context";
import { activeAgent, defaultSessionStore, markWiped } from "./session-store";

type ProviderProps = {
  renderLink: RenderLink;
  // The host router's navigate, for clicks that aren't links (chart marks).
  navigate: Navigate;
  // The current route's query params and the host router's way to change them: tables keep their
  // search, filters, sort and page there (shareable, restored by Back).
  search: SearchParams;
  setSearch: SetSearch;
  fetch?: typeof fetch;
  children: ReactNode;
};

// Configures the API client once (token of the active agent) and provides the
// host's link renderer, navigate and query-param seam. Needs a QueryClientProvider above it.
// A 401 for the active agent's token (any /my/* query or action) marks it wiped, so SessionGate
// shows the notice, and refetches the server status for the new reset date.
export function SpaceTradersProvider({
  renderLink,
  navigate,
  search,
  setSearch,
  fetch,
  children,
}: ProviderProps): ReactElement {
  const client = useQueryClient();

  const searchStore = useMemo(() => ({ search, setSearch }), [search, setSearch]);

  // Before the first child renders: children's queries fire on mount.
  useState(() => {
    const store = defaultSessionStore();

    const options: ConfigureOptions = {
      getToken: () => activeAgent(store)?.token,
      onUnauthorized: (request) => {
        const agent = activeAgent(store);

        if (
          agent === undefined ||
          request.headers.get("authorization") !== `Bearer ${agent.token}`
        ) {
          return;
        }

        markWiped(store, agent.id);
        void client.invalidateQueries({ queryKey: getStatusQueryKey() });
      },
    };

    if (fetch !== undefined) {
      options.fetch = fetch;
    }

    configureSpaceTraders(options);
  });

  return (
    <LinkContext value={renderLink}>
      <NavigateContext value={navigate}>
        <SearchContext value={searchStore}>{children}</SearchContext>
      </NavigateContext>
    </LinkContext>
  );
}
