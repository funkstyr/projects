import { type } from "arktype";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const fixtureSchema = type({
  method: "string",
  path: "string",
  status: "number",
  body: "unknown",
}).array();

export type Fixture = typeof fixtureSchema.infer;

const API_PREFIX = "/v2";

export function loadFixture(name: string): Fixture {
  // (not `new URL(.., import.meta.url)`: vite rewrites that into a root-relative asset URL)
  const path = join(import.meta.dirname, "../../fixtures", `${name}.json`);

  const parsed = fixtureSchema(JSON.parse(readFileSync(path, "utf8")));

  if (parsed instanceof type.errors) {
    throw new Error(`Bad fixture ${name}: ${parsed.summary}`);
  }

  return parsed;
}

function requestKey(input: Parameters<typeof fetch>[0], init?: RequestInit): string {
  const request = new Request(input, init);
  const url = new URL(request.url);

  const path =
    (url.pathname.startsWith(API_PREFIX) ? url.pathname.slice(API_PREFIX.length) : url.pathname) +
    url.search;

  return `${request.method} ${path}`;
}

export function fixtureFetch(...scenarios: Array<Fixture>): typeof fetch {
  const entries = scenarios.flat();

  const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    const key = requestKey(input, init);
    const match = entries.findLast((entry) => `${entry.method} ${entry.path}` === key);

    if (match === undefined) {
      return Promise.reject(new Error(`No fixture for ${key}`));
    }

    return Promise.resolve(
      new Response(JSON.stringify(match.body), {
        status: match.status,
        headers: { "Content-Type": "application/json" },
      }),
    );
  };

  return Object.assign(handler, { preconnect: () => undefined });
}
