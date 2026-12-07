import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersAccountPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/account")({
  component: SpaceTradersAccountPage,
});
