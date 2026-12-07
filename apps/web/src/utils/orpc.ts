import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { RouterClient } from "@orpc/server";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryCache, QueryClient } from "@tanstack/react-query";

import type { AppRouter } from "@projects/api/routers/index";
import { toast } from "@projects/core-ui/toast";
import { env } from "@projects/env/web";

import { isSilentQuery } from "./silent-query";

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (isSilentQuery(query)) {
        return;
      }

      toast.error(`Error: ${error.message}`, {
        action: {
          label: "retry",
          onAction: () => query.invalidate(),
        },
      });
    },
  }),
});

const link = new RPCLink({
  url: `${env.VITE_SERVER_URL}/rpc`,
  fetch(url, options) {
    return fetch(url, {
      ...options,
      credentials: "include",
    });
  },
});

export const client = createORPCClient<RouterClient<AppRouter>>(link);

export const orpc = createTanstackQueryUtils(client);
