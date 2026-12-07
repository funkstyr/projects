import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersAgentPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/agents/$agentSymbol")({
  component: RouteComponent,
});

function RouteComponent(): React.ReactElement {
  const { agentSymbol } = Route.useParams();

  return <SpaceTradersAgentPage agentSymbol={agentSymbol} />;
}
