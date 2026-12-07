import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import type { RenderLink } from "../nav/link-contexts";
import { defaultSessionStore, forgetAccount, forgetAgent } from "../session/session-store";
import { SpaceTradersProvider } from "../session/spacetraders-provider";

const renderLink: RenderLink = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
);

// Fresh QueryClient and an empty session store around each test.
export function renderSt(
  ui: ReactNode,
  fetchImpl: typeof fetch,
  queries: { retry?: number; retryDelay?: number } = {},
): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, ...queries } } });

  render(
    <QueryClientProvider client={client}>
      <SpaceTradersProvider
        fetch={fetchImpl}
        renderLink={renderLink}
        navigate={vi.fn<(to: string) => void>()}
      >
        {ui}
      </SpaceTradersProvider>
    </QueryClientProvider>,
  );

  return client;
}

afterEach(() => {
  cleanup();

  const store = defaultSessionStore();

  for (const agent of store.agents.toArray) {
    forgetAgent(store, agent.id);
  }

  forgetAccount(store);
});
