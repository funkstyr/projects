import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersFleetPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/fleet/")({
  component: SpaceTradersFleetPage,
});
