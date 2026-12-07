import { createFileRoute, Outlet } from "@tanstack/react-router";

import { SpaceTradersLayout } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders")({
  component: RouteComponent,
});

function RouteComponent(): React.ReactElement {
  return (
    <SpaceTradersLayout>
      <Outlet />
    </SpaceTradersLayout>
  );
}
