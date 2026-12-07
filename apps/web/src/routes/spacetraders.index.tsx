import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersOverviewPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/")({
  component: SpaceTradersOverviewPage,
});
