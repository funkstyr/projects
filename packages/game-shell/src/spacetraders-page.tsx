import { useCallback, useMemo } from "react";
import type { ReactElement, ReactNode } from "react";
import { Link, defaultParseSearch, useLocation, useNavigate } from "@tanstack/react-router";
import type { AnySchema } from "@tanstack/react-router";

import { GameHeader } from "@projects/core-ui/game-header";
import { Skeleton } from "@projects/core-ui/skeleton";
import { useIsClient } from "@projects/core-ui/use-is-client";
import {
  SessionGate,
  SpaceTradersProvider,
  href as stHref,
} from "@projects/spacetraders/spacetraders-app";
import type { RenderLink, SearchPatch } from "@projects/spacetraders/spacetraders-app";

import { stSearchParams } from "./spacetraders/search-params";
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

const ACCOUNT = stHref({ to: "account" });

// Every SpaceTraders route renders inside this. The session (tokens) lives in localStorage, so
// the game only renders on the client.
export function SpaceTradersLayout({ children }: { children: ReactNode }): ReactElement {
  useDocumentTitle("SpaceTraders");

  const isClient = useIsClient();

  const routerNavigate = useNavigate();

  // The Account screen manages agents, so it shows with no agent active or a wiped one too.
  const onAccount = useLocation({
    select: (location) => location.pathname.replace(/\/$/, "") === ACCOUNT,
  });

  const navigate = useCallback(
    (to: string) => {
      void routerNavigate({ to });
    },
    [routerNavigate],
  );

  // The tables' search, filters, sort and page live in the URL query (shareable; Back restores).
  const searchStr = useLocation({ select: (location) => location.searchStr });

  // Parsed as the router parses it (both apps keep the default parser).
  const search = useMemo(() => stSearchParams(defaultParseSearch(searchStr)), [searchStr]);

  const setSearch = useCallback(
    (patch: SearchPatch, { replace }: { replace: boolean }) => {
      void routerNavigate({
        to: ".",
        // Merged into the raw search, so params the tables don't read survive; the router
        // leaves keys set to undefined out of the URL.
        search: (previous: AnySchema) => ({ ...previous, ...patch }),
        replace,
      });
    },
    [routerNavigate],
  );

  const page = <div className="mx-auto w-full max-w-7xl px-4 py-6">{children}</div>;

  return (
    <>
      <GameHeader title="SpaceTraders" className="max-w-7xl" />

      {isClient ? (
        <SpaceTradersProvider
          renderLink={RouterLink}
          navigate={navigate}
          search={search}
          setSearch={setSearch}
        >
          <SessionGate ungated={onAccount ? page : undefined}>
            <SpaceTradersSubNav />

            {page}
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
  AccountScreen as SpaceTradersAccountPage,
  AgentScreen as SpaceTradersAgentPage,
  AgentsScreen as SpaceTradersAgentsPage,
  ContractScreen as SpaceTradersContractPage,
  ContractsScreen as SpaceTradersContractsPage,
  FleetScreen as SpaceTradersFleetPage,
  GalaxyScreen as SpaceTradersGalaxyPage,
  OverviewScreen as SpaceTradersOverviewPage,
  ShipScreen as SpaceTradersShipPage,
  SystemScreen as SpaceTradersSystemPage,
  TradeRoutesScreen as SpaceTradersTradePage,
  WaypointScreen as SpaceTradersWaypointPage,
} from "@projects/spacetraders/spacetraders-app";
