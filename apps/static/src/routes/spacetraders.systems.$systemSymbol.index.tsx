import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersSystemPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/systems/$systemSymbol/")({
  component: RouteComponent,
});

function RouteComponent(): React.ReactElement {
  const { systemSymbol } = Route.useParams();

  return <SpaceTradersSystemPage systemSymbol={systemSymbol} />;
}
