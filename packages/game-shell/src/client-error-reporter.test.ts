import { afterEach, describe, expect, it } from "vitest";

import { reportRoomDecodeFailure } from "@projects/room-client/decode-failures";

import {
  clientErrorEndpoint,
  installErrorReporter,
  reportClientError,
} from "./client-error-reporter";

const ENDPOINT = "https://api.example/client-errors";

let uninstall: () => void = () => {};

afterEach(() => uninstall());

// Installs a reporter whose beacons land in the returned list, parsed.
function install({
  endpoint = ENDPOINT,
  maxReports,
}: { endpoint?: string | null; maxReports?: number } = {}) {
  const sent: Array<{ endpoint: string; report: unknown }> = [];

  uninstall = installErrorReporter({
    endpoint: endpoint ?? undefined,
    send: (to, body) => sent.push({ endpoint: to, report: JSON.parse(body) }),
    maxReports,
  });

  return sent;
}

// An uncaught error as the page sees it. Marked handled, or jsdom passes it on to vitest as
// an unhandled error of the test run.
function uncaught(message: string): void {
  const event = new ErrorEvent("error", {
    error: new TypeError(message),
    message,
    cancelable: true,
  });

  window.addEventListener("error", (handled) => handled.preventDefault(), { once: true });
  window.dispatchEvent(event);
}

function unhandled(reason: string): void {
  window.dispatchEvent(Object.assign(new Event("unhandledrejection"), { reason }));
}

describe("installErrorReporter", () => {
  it("reports an uncaught error with its stack and the page, without its query", () => {
    window.history.replaceState(null, "", "/royalty?seed=42");

    const sent = install();

    uncaught("board is undefined");

    expect(sent).toEqual([
      {
        endpoint: ENDPOINT,
        report: {
          kind: "error",
          message: "board is undefined",
          stack: expect.stringContaining("TypeError: board is undefined"),
          url: `${window.location.origin}/royalty`,
        },
      },
    ]);
  });

  it("reports an unhandled rejection, a caught render error and an undecodable Room frame", () => {
    const sent = install();

    unhandled("socket closed");
    reportClientError("boundary", new Error("Seat has no player"));
    reportRoomDecodeFailure('{"kind":"royalty.table"}', "payload must be an object");

    expect(sent.map(({ report }) => report)).toEqual([
      expect.objectContaining({ kind: "unhandledrejection", message: "socket closed" }),
      expect.objectContaining({ kind: "boundary", message: "Seat has no player" }),
      expect.objectContaining({
        kind: "room-decode",
        message: "royalty.table: payload must be an object",
      }),
    ]);
  });

  it("sends one report per distinct error, and stops at the page's limit", () => {
    const sent = install({ maxReports: 2 });

    uncaught("same");
    uncaught("same");
    uncaught("other");
    uncaught("third");

    expect(sent.map(({ report }) => report)).toEqual([
      expect.objectContaining({ message: "same" }),
      expect.objectContaining({ message: "other" }),
    ]);
  });

  it("does nothing without an endpoint, and nothing once uninstalled", () => {
    const none = install({ endpoint: null });

    uncaught("no endpoint");
    expect(none).toEqual([]);

    const sent = install();

    uninstall();
    uncaught("after uninstall");
    reportClientError("boundary", new Error("after uninstall"));

    expect(sent).toEqual([]);
  });
});

describe("clientErrorEndpoint", () => {
  it("is the beacon's path on the given server, and none without one", () => {
    expect(clientErrorEndpoint("https://rooms.example.workers.dev")).toBe(
      "https://rooms.example.workers.dev/client-errors",
    );
    expect(clientErrorEndpoint("http://localhost:3000/")).toBe(
      "http://localhost:3000/client-errors",
    );
    expect(clientErrorEndpoint(undefined)).toBeUndefined();
  });
});
