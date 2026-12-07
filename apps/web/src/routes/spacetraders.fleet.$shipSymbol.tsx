import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersShipPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/fleet/$shipSymbol")({
  component: RouteComponent,
});

function RouteComponent(): React.ReactElement {
  const { shipSymbol } = Route.useParams();

  return <SpaceTradersShipPage shipSymbol={shipSymbol} />;
}
