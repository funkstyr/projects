import { createFileRoute, Outlet } from "@tanstack/react-router";

import { QueryProvider } from "../components/query-provider";

export const Route = createFileRoute("/tic-tac-toe")({
  component: RouteComponent,
});

// The Room pages under /tic-tac-toe/m fetch the Lobby.
function RouteComponent(): React.ReactElement {
  return (
    <QueryProvider>
      <Outlet />
    </QueryProvider>
  );
}
