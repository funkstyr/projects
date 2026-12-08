import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersGalaxyPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/galaxy")({
  component: SpaceTradersGalaxyPage,
});
