import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider, createRouter } from "@tanstack/react-router";

import { routeViewTransition } from "@projects/core-ui/view-transition";
import { ErrorScreen } from "@projects/game-shell/error-screen";

import { routeTree } from "./routeTree.gen";

const router = createRouter({
  routeTree,
  // Vite's base (`/projects/` on Pages, `/` on a Preview), set in vite.config.ts.
  basepath: import.meta.env.BASE_URL,
  scrollRestoration: true,
  // Page changes run as `route` view transitions (none under reduced motion).
  defaultViewTransition: routeViewTransition,
  defaultPreloadStaleTime: 0,
  defaultNotFoundComponent: () => <div>Not Found</div>,
  // A page that throws while rendering says so and offers a reload, instead of going blank.
  defaultErrorComponent: ({ error }) => <ErrorScreen error={error} />,
});

declare module "@tanstack/react-router" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- TanStack Router's Register: only an interface merges
  interface Register {
    router: typeof router;
  }
}

const container = document.getElementById("app");

if (!container) {
  throw new Error("missing #app root");
}

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
