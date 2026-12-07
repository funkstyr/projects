import { Outlet, createRootRoute } from "@tanstack/react-router";

import { AppShell } from "@projects/game-shell/app-shell";

import PwaUpdate from "../components/pwa-update";

const HOME = { to: "/", label: "Projects" } as const;

const LINKS = [
  { to: "/idle", label: "Idle" },
  { to: "/royalty", label: "Royalty" },
  { to: "/tic-tac-toe", label: "Tic-tac-toe" },
  { to: "/timer", label: "Workouts" },
  { to: "/spacetraders", label: "SpaceTraders" },
] as const;

const NAV = { home: HOME, links: LINKS };

const EXTRAS = <PwaUpdate />;

export const Route = createRootRoute({
  component: RootComponent,
});

function RootComponent() {
  return (
    <AppShell nav={NAV} extras={EXTRAS} exposeAgentOnWindow={import.meta.env.DEV}>
      <Outlet />
    </AppShell>
  );
}
