import { type } from "arktype";
import type { Type } from "arktype";

import { isAllowedOrigin } from "./origin";

// The client error beacon: a browser's report of a crash it would otherwise keep to itself
// (an uncaught error, an unhandled rejection, an error screen, a Room frame it couldn't
// decode). apps/server and the rooms-worker serve it at POST /client-errors and log each
// report; game-shell's error reporter sends them.

export const CLIENT_ERROR_PATH = "/client-errors";

// A report's body, at most: a message, a trimmed stack and the page.
export const MAX_REPORT_BYTES = 8192;

// Reports one client may send a minute; past that they're dropped (429) until the next.
export const REPORTS_PER_WINDOW = 20;

const WINDOW_MS = 60_000;

export type ClientErrorReport = {
  kind: "error" | "unhandledrejection" | "boundary" | "room-decode";
  message: string;
  stack?: string;
  url?: string;
};

export const clientErrorReport: Type<ClientErrorReport> = type({
  kind: "'error' | 'unhandledrejection' | 'boundary' | 'room-decode'",
  message: "string <= 1000",
  "stack?": "string <= 6000",
  "url?": "string <= 1000",
});

const reportJson = type("string.json.parse").pipe(clientErrorReport);

export type ClientErrorBeaconOptions = {
  // Pages allowed to report (the web app, or the Pages site): any other Origin gets a 403.
  allowedOrigins: ReadonlyArray<string>;
  log: (report: ClientErrorReport) => void;
  now?: () => number;
};

// Answers a beacon request from `client` (its IP): 204 once logged.
export type ClientErrorBeacon = (request: Request, client: string) => Promise<Response>;

// Counts each client's reports in the current minute. A new minute starts every count over,
// so the map only ever holds one minute's clients.
function windowCounter(now: () => number): (client: string) => boolean {
  let window = -1;
  const counts = new Map<string, number>();

  return (client) => {
    const current = Math.floor(now() / WINDOW_MS);

    if (current !== window) {
      window = current;
      counts.clear();
    }

    const count = (counts.get(client) ?? 0) + 1;

    counts.set(client, count);

    return count <= REPORTS_PER_WINDOW;
  };
}

// A body's reader, as both runtimes type it (Bun's and workerd's differ).
type ChunkReader = {
  read: () => Promise<{ done: true; value?: undefined } | { done: false; value: Uint8Array }>;
  cancel: () => Promise<void>;
};

// Reads the rest of `reader` into `chunks`, or stops (null) once they pass `max` bytes.
async function readUpTo(
  reader: ChunkReader,
  max: number,
  chunks: Array<Uint8Array>,
  size: number,
): Promise<Array<Uint8Array> | null> {
  const { done, value } = await reader.read();

  if (done) {
    return chunks;
  }

  if (size + value.byteLength > max) {
    await reader.cancel();

    return null;
  }

  chunks.push(value);

  return await readUpTo(reader, max, chunks, size + value.byteLength);
}

// The body as text, or null once it passes `max` bytes: the rest is never read.
async function readBounded(request: Request, max: number): Promise<string | null> {
  if (Number(request.headers.get("Content-Length") ?? 0) > max) {
    return null;
  }

  if (request.body === null) {
    return "";
  }

  const chunks = await readUpTo(request.body.getReader(), max, [], 0);

  return chunks === null ? null : await new Blob(chunks).text();
}

const empty = (status: number): Response => new Response(null, { status });

export function clientErrorBeacon({
  allowedOrigins,
  log,
  now = Date.now,
}: ClientErrorBeaconOptions): ClientErrorBeacon {
  const withinLimit = windowCounter(now);

  return async (request, client) => {
    if (request.method !== "POST") {
      return empty(405);
    }

    if (!isAllowedOrigin(request.headers.get("Origin"), allowedOrigins)) {
      return empty(403);
    }

    if (!withinLimit(client)) {
      return empty(429);
    }

    const body = await readBounded(request, MAX_REPORT_BYTES);

    if (body === null) {
      return empty(413);
    }

    const report = reportJson(body);

    if (report instanceof type.errors) {
      return empty(400);
    }

    log(report);

    return empty(204);
  };
}
