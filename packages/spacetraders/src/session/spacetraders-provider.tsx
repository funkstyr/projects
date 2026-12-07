import { useState } from "react";
import type { ReactElement, ReactNode } from "react";

import { configureSpaceTraders } from "@projects/spacetraders-api/query";
import type { ConfigureOptions } from "@projects/spacetraders-api/query";

import { LinkContext } from "../nav/link-context";
import type { RenderLink } from "../nav/link-context";
import { activeAgent, defaultSessionStore } from "./session-store";

type ProviderProps = {
  renderLink: RenderLink;
  fetch?: typeof fetch;
  children: ReactNode;
};

// Configures the API client once (token of the active agent) and provides the
// host's link renderer. Needs a QueryClientProvider above it.
export function SpaceTradersProvider({ renderLink, fetch, children }: ProviderProps): ReactElement {
  // Before the first child renders: children's queries fire on mount.
  useState(() => {
    const options: ConfigureOptions = {
      getToken: () => activeAgent(defaultSessionStore())?.token,
    };

    if (fetch !== undefined) {
      options.fetch = fetch;
    }

    configureSpaceTraders(options);
  });

  return <LinkContext value={renderLink}>{children}</LinkContext>;
}
