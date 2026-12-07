import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { vi } from "vitest";

import type { Navigate, RenderLink } from "../nav/link-contexts";
import { SpaceTradersProvider } from "../session/spacetraders-provider";

const renderLink: RenderLink = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
);

type Options = { retry?: number; retryDelay?: number; navigate?: Navigate };

// A fresh QueryClient per test; test/setup.ts empties the DOM and the session store after each one.
export function renderSt(
  ui: ReactNode,
  fetchImpl: typeof fetch,
  { navigate = vi.fn<Navigate>(), ...queries }: Options = {},
): QueryClient {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, ...queries } } });

  render(
    <QueryClientProvider client={client}>
      <SpaceTradersProvider fetch={fetchImpl} renderLink={renderLink} navigate={navigate}>
        {ui}
      </SpaceTradersProvider>
    </QueryClientProvider>,
  );

  return client;
}
