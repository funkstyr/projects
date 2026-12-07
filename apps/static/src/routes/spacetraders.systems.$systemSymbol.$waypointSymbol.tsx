import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersWaypointPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/systems/$systemSymbol/$waypointSymbol")({
  component: RouteComponent,
});

function RouteComponent(): React.ReactElement {
  const { systemSymbol, waypointSymbol } = Route.useParams();

  return <SpaceTradersWaypointPage systemSymbol={systemSymbol} waypointSymbol={waypointSymbol} />;
}
