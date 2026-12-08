import { metrics, trace } from "@opentelemetry/api";

import type { ClientErrorReport } from "@projects/room-server/client-error-beacon";

// A browser's crash report (POST /client-errors) into the server's telemetry: a counter by
// kind for the dashboards, an event on the request's span for the trace, and one structured
// log line with the message and stack.

const clientErrors = metrics.getMeter("server").createCounter("client_errors", {
  description: "Crash reports from browsers, by kind",
});

export function logClientError(report: ClientErrorReport): void {
  clientErrors.add(1, { kind: report.kind });

  trace.getActiveSpan()?.addEvent("client_error", {
    "client_error.kind": report.kind,
    "client_error.message": report.message,
  });

  console.error({
    event: "client_error",
    kind: report.kind,
    message: report.message,
    url: report.url ?? null,
    stack: report.stack ?? null,
  });
}
