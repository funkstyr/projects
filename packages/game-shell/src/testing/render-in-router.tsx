import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import type { AnyRouter } from "@tanstack/react-router";
import { act, render } from "@testing-library/react";

import { Toaster } from "@projects/core-ui/toaster";

// Renders `Page` at every path of an in-memory router, so a test can follow
// where the page navigates (`router.state.location`) without the app's
// route tree. `basepath` stands in for the static app's `/projects/`.
export async function renderInRouter(
  Page: () => React.ReactElement,
  path = "/",
  basepath = "/",
): Promise<AnyRouter> {
  const rootRoute = createRootRoute({ component: Outlet });

  const pageRoute = createRoute({ getParentRoute: () => rootRoute, path: "$", component: Page });

  const router = createRouter({
    routeTree: rootRoute.addChildren([pageRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
    basepath,
  });

  await act(async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />

        <Toaster />
      </QueryClientProvider>,
    );

    await router.load();
  });

  return router;
}
