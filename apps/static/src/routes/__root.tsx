import { Outlet, createRootRoute } from "@tanstack/react-router";

import { env } from "@projects/env/web";
import { AppShell } from "@projects/game-shell/app-shell";
import {
  clientErrorEndpoint,
  useClientErrorReporter,
} from "@projects/game-shell/client-error-reporter";

import PwaUpdate from "../components/pwa-update";

const HOME = { to: "/", label: "Projects" } as const;

const LINKS = [
  { to: "/idle", label: "Idle" },
  { to: "/royalty", label: "Royalty" },
  { to: "/spacetraders", label: "SpaceTraders" },
  { to: "/tic-tac-toe", label: "Tic-tac-toe" },
  { to: "/timer", label: "Workouts" },
] as const;

const NAV = { home: HOME, links: LINKS };

const EXTRAS = <PwaUpdate />;

export const Route = createRootRoute({
  component: RootComponent,
});

// The guest site has no server of its own: crash reports go to the rooms-worker, or nowhere.
const CLIENT_ERRORS = clientErrorEndpoint(env.VITE_ROOM_HOST);

function RootComponent() {
  useClientErrorReporter(CLIENT_ERRORS);

  return (
    <AppShell nav={NAV} extras={EXTRAS} exposeAgentOnWindow={import.meta.env.DEV}>
      <Outlet />
    </AppShell>
  );
}
