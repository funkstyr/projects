import "./index.css";

import { QueryClientProvider } from "@tanstack/react-query";
import { createRouter as createTanStackRouter } from "@tanstack/react-router";

import { routeViewTransition } from "@projects/core-ui/view-transition";
import { ErrorScreen } from "@projects/game-shell/error-screen";

import Loader from "./components/loader";
import { routeTree } from "./routeTree.gen";
import { orpc, queryClient } from "./utils/orpc";

export const getRouter = () => {
  const router = createTanStackRouter({
    routeTree,
    scrollRestoration: true,
    // Page changes run as `route` view transitions (none under reduced motion).
    defaultViewTransition: routeViewTransition,
    defaultPreloadStaleTime: 0,
    context: { orpc, queryClient },
    defaultPendingComponent: () => <Loader />,
    defaultNotFoundComponent: () => <div>Not Found</div>,
    // A page that throws while rendering says so and offers a reload, instead of going blank.
    defaultErrorComponent: ({ error }) => <ErrorScreen error={error} />,
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });

  return router;
};

declare module "@tanstack/react-router" {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- TanStack Router's Register: only an interface merges
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
