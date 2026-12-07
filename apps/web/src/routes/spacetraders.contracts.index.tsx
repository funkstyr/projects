import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersContractsPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/contracts/")({
  component: SpaceTradersContractsPage,
});
