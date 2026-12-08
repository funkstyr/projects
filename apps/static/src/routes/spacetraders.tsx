import { createFileRoute, Outlet } from "@tanstack/react-router";

import { SpaceTradersLayout } from "@projects/game-shell/spacetraders-page";

import { QueryProvider } from "../components/query-provider";

export const Route = createFileRoute("/spacetraders")({
  component: RouteComponent,
});

function RouteComponent(): React.ReactElement {
  return (
    <QueryProvider>
      <SpaceTradersLayout>
        <Outlet />
      </SpaceTradersLayout>
    </QueryProvider>
  );
}
