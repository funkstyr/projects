import { clientErrorBeacon } from "@projects/room-server/client-error-beacon";
import type { ClientErrorBeacon } from "@projects/room-server/client-error-beacon";

import { logEvent } from "./log";

// The guest site's crash reports (game-shell's error reporter), as `client_error` lines in
// Workers Logs. The Worker keeps one per isolate, so the beacon's per-address rate limit is
// per isolate too: a cap on noise, not a quota.
export function workerClientErrors(allowedOrigins: ReadonlyArray<string>): ClientErrorBeacon {
  return clientErrorBeacon({
    allowedOrigins,
    log: (report) =>
      logEvent(
        "client_error",
        {
          kind: report.kind,
          message: report.message,
          url: report.url ?? null,
          stack: report.stack ?? null,
        },
        "error",
      ),
  });
}
