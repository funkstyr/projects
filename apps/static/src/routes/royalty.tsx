import { createFileRoute, Outlet } from "@tanstack/react-router";

import { QueryProvider } from "../components/query-provider";

export const Route = createFileRoute("/royalty")({
  component: RouteComponent,
});

// The Room pages under /royalty/m fetch the Lobby.
function RouteComponent(): React.ReactElement {
  return (
    <QueryProvider>
      <Outlet />
    </QueryProvider>
  );
}
