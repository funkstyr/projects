import { cleanup } from "@testing-library/react";
import { cleanStores } from "nanostores";
import { afterEach } from "vitest";

// better-auth's client, once a test file has loaded it. Not imported here: a test file may
// stub `fetch` before it loads the client, which captures `fetch` when it is created.
const BROADCAST_CHANNEL = Symbol.for("better-auth:broadcast-channel");

// Unmounts what the test rendered, then runs the auth client's store cleanups now, while the
// window still exists. Left to nanostores' unmount timer (about a second), the session's
// `storage` listener is removed after jsdom has torn the window down, failing the run (#297).
afterEach(async () => {
  cleanup();

  if (!(BROADCAST_CHANNEL in globalThis)) {
    return;
  }

  const { authClient } = await import("@/lib/auth-client");

  // The client is a path proxy: it hands back atoms by name but lists none.
  const { atoms } = authClient.$store;

  cleanStores(atoms["session"], atoms["$sessionSignal"]);
});
