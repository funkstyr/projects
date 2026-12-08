import type { ReactElement, ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// Server state from the rooms-worker (the Lobby) and the SpaceTraders API; everything else on
// this site is local. Only the routes that fetch wrap their pages in this, so TanStack Query loads
// with them and stays out of the entry chunk. One client for the whole visit: SpaceTraders keeps
// its cache from one screen to the next, and a Room page finds the Lobby's.
const queryClient = new QueryClient();

export function QueryProvider({ children }: { children: ReactNode }): ReactElement {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
