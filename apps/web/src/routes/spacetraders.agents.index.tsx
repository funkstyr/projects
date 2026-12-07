import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersAgentsPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/agents/")({
  component: SpaceTradersAgentsPage,
});
