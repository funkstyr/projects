import { createEnv } from "@t3-oss/env-core";
// zod's mini build: these two checks are in every web app's entry chunk, and classic zod's
// chainable schemas bring the whole library with them. `_default` is its `.default()`.
import { _default as withDefault, optional, url } from "zod/mini";

type ImportMetaEnvRecord = Record<string, string | boolean | undefined>;

export const env = createEnv({
  clientPrefix: "VITE_",
  client: {
    VITE_SERVER_URL: withDefault(url(), "http://localhost:3000"),
    // When set, tic-tac-toe Rooms connect here (the Cloudflare rooms-worker)
    // as signed-out guests, instead of to `VITE_SERVER_URL` with a session.
    VITE_ROOM_HOST: optional(url()),
  },
  // SAFETY: this module is only consumed by Vite-bundled apps, where Vite
  // defines `import.meta.env` as a flat object of string/boolean values
  // (`VITE_*` vars plus MODE/DEV/PROD/SSR). This package has no `vite/client`
  // types to describe that, so the shape is stated here.
  runtimeEnv: (import.meta as ImportMeta & { env: ImportMetaEnvRecord }).env,
  emptyStringAsUndefined: true,
});
