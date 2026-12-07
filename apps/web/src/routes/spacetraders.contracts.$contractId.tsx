import { createFileRoute } from "@tanstack/react-router";

import { SpaceTradersContractPage } from "@projects/game-shell/spacetraders-page";

export const Route = createFileRoute("/spacetraders/contracts/$contractId")({
  component: RouteComponent,
});

function RouteComponent(): React.ReactElement {
  const { contractId } = Route.useParams();

  return <SpaceTradersContractPage contractId={contractId} />;
}
