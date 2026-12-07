import { useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { configureSpaceTraders, getStatusQueryKey } from "@projects/spacetraders-api/query";
import type { ConfigureOptions } from "@projects/spacetraders-api/query";

import { LinkContext, NavigateContext } from "../nav/link-contexts";
import type { Navigate, RenderLink } from "../nav/link-contexts";
import { activeAgent, defaultSessionStore, markWiped } from "./session-store";

type ProviderProps = {
  renderLink: RenderLink;
  // The host router's navigate, for clicks that aren't links (chart marks).
  navigate: Navigate;
  fetch?: typeof fetch;
  children: ReactNode;
};

// Configures the API client once (token of the active agent) and provides the
// host's link renderer and navigate. Needs a QueryClientProvider above it.
// A 401 for the active agent's token (any /my/* query or action) marks it wiped, so SessionGate
// shows the notice, and refetches the server status for the new reset date.
export function SpaceTradersProvider({
  renderLink,
  navigate,
  fetch,
  children,
}: ProviderProps): ReactElement {
  const client = useQueryClient();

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
      <NavigateContext value={navigate}>{children}</NavigateContext>
    </LinkContext>
  );
}
