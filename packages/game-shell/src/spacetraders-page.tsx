import { useCallback } from "react";
import type { ReactElement, ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";

import { GameHeader } from "@projects/core-ui/game-header";
import { Skeleton } from "@projects/core-ui/skeleton";
import { useIsClient } from "@projects/core-ui/use-is-client";
import { SessionGate, SpaceTradersProvider } from "@projects/spacetraders/spacetraders-app";
import type { RenderLink } from "@projects/spacetraders/spacetraders-app";

import { SpaceTradersSubNav } from "./spacetraders/sub-nav";
import { useDocumentTitle } from "./use-document-title";

// The host router's Link, so SpaceTraders' links keep the basepath and the QueryClient.
// StLink calls renderLink as a plain function, not as a component: keep this hook-free.
export function RouterLink({ href, className, children }: Parameters<RenderLink>[0]): ReactElement {
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  );
}

// Every SpaceTraders route renders inside this. The session (tokens) lives in localStorage, so
// the game only renders on the client.
export function SpaceTradersLayout({ children }: { children: ReactNode }): ReactElement {
  useDocumentTitle("SpaceTraders");

  const isClient = useIsClient();

  const routerNavigate = useNavigate();

  const navigate = useCallback(
    (to: string) => {
      void routerNavigate({ to });
    },
    [routerNavigate],
  );

  return (
    <>
      <GameHeader title="SpaceTraders" className="max-w-7xl" />

      {isClient ? (
        <SpaceTradersProvider renderLink={RouterLink} navigate={navigate}>
          <SessionGate>
            <SpaceTradersSubNav />

            <div className="mx-auto w-full max-w-7xl px-4 py-6">{children}</div>
          </SessionGate>
        </SpaceTradersProvider>
      ) : (
        <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-6">
          <Skeleton className="h-12 w-full" />

          <Skeleton className="h-64 w-full" />
        </div>
      )}
    </>
  );
}

// One page per route, each taking its route params as props: the package's screens as they are.
export {
  AgentScreen as SpaceTradersAgentPage,
  AgentsScreen as SpaceTradersAgentsPage,
  ContractScreen as SpaceTradersContractPage,
  ContractsScreen as SpaceTradersContractsPage,
  FleetScreen as SpaceTradersFleetPage,
  OverviewScreen as SpaceTradersOverviewPage,
  ShipScreen as SpaceTradersShipPage,
  SystemScreen as SpaceTradersSystemPage,
  WaypointScreen as SpaceTradersWaypointPage,
} from "@projects/spacetraders/spacetraders-app";
