import { useEffect } from "react";

import { onRoomDecodeFailure } from "@projects/room-client/decode-failures";

// Tells a server about crashes a player would otherwise keep to themselves: uncaught errors,
// unhandled rejections, a render error caught by an error screen, and Room frames the client
// couldn't decode. Each goes as a beacon to room-server's client error beacon
// (`POST /client-errors` on apps/server, or the rooms-worker for the guest site), which
// checks the same shape and limits.

export type ClientErrorKind = "error" | "unhandledrejection" | "boundary" | "room-decode";

// Delivers one report's JSON to the endpoint, without waiting or failing.
export type ReportSender = (endpoint: string, body: string) => void;

type InstallOptions = {
  // Where reports go; undefined (a guest site with no rooms-worker) sends nothing.
  endpoint: string | undefined;
  send?: ReportSender;
  // Reports one page load sends at most, so a crash in a loop doesn't flood the server.
  maxReports?: number | undefined;
};

// The beacon's limits (room-server's client-error-beacon): longer text is cut, not refused.
const MAX_MESSAGE = 1000;
const MAX_STACK = 6000;
const MAX_URL = 1000;

const DEFAULT_MAX_REPORTS = 10;

// `sendBeacon` outlives a page being closed or reloaded, which an error screen's Reload does.
// Its body is text, a simple request, so there's no CORS preflight.
const sendBeacon: ReportSender = (endpoint, body) => {
  navigator.sendBeacon(endpoint, body);
};

// What was thrown or rejected: an Error, or any value (a string, mostly) as the message.
let current: ((kind: ClientErrorKind, cause: unknown) => void) | undefined;

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

// The page without its query or hash, which can hold a Room's secret or a search.
function pageUrl(): string {
  return `${window.location.origin}${window.location.pathname}`.slice(0, MAX_URL);
}

type ReportBody = { kind: ClientErrorKind; message: string; stack?: string; url: string };

function reportBody(kind: ClientErrorKind, cause: unknown): string {
  const body: ReportBody = {
    kind,
    message: messageOf(cause).slice(0, MAX_MESSAGE),
    url: pageUrl(),
  };

  if (cause instanceof Error && cause.stack !== undefined) {
    body.stack = cause.stack.slice(0, MAX_STACK);
  }

  return JSON.stringify(body);
}

// Starts reporting this page's crashes to `endpoint`; returns how to stop.
export function installErrorReporter({
  endpoint,
  send = sendBeacon,
  maxReports = DEFAULT_MAX_REPORTS,
}: InstallOptions): () => void {
  if (endpoint === undefined) {
    return () => {};
  }

  const seen = new Set<string>();

  const report = (kind: ClientErrorKind, cause: unknown): void => {
    const key = `${kind}:${messageOf(cause)}`;

    if (seen.has(key) || seen.size >= maxReports) {
      return;
    }

    seen.add(key);
    send(endpoint, reportBody(kind, cause));
  };

  const onError = (event: ErrorEvent): void => report("error", event.error ?? event.message);

  const onRejection = (event: PromiseRejectionEvent): void =>
    report("unhandledrejection", event.reason);

  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);

  const stopRoom = onRoomDecodeFailure(({ kind, error }) =>
    report("room-decode", kind === undefined ? error : `${kind}: ${error}`),
  );

  current = report;

  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
    stopRoom();

    if (current === report) {
      current = undefined;
    }
  };
}

// Reports an error the app caught itself (an error screen's), if a reporter is installed.
export function reportClientError(kind: ClientErrorKind, cause: unknown): void {
  current?.(kind, cause);
}

// The beacon on `server` (apps/server, or the rooms-worker): the same path on both.
export function clientErrorEndpoint(server: string | undefined): string | undefined {
  return server === undefined ? undefined : new URL("/client-errors", server).href;
}

// Reports the page's crashes to `endpoint` while the calling component (an app's root) is
// mounted: in the browser only, since effects don't run in SSR.
export function useClientErrorReporter(endpoint: string | undefined): void {
  useEffect(() => installErrorReporter({ endpoint }), [endpoint]);
}
