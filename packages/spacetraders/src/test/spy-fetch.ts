type SpyFetch = {
  fetch: typeof fetch;
  // How many requests matched `METHOD /path` (path without the /v2 prefix or query string).
  count: (method: string, path: string) => number;
};

// Read without constructing a Request: that would consume a POST body before it is sent.
function requestKey(input: Parameters<typeof fetch>[0], init?: RequestInit): string {
  const method = input instanceof Request ? input.method : (init?.method ?? "GET");
  const url = input instanceof Request ? input.url : String(input);

  return `${method} ${new URL(url).pathname}`;
}

// Wraps a fetch and counts requests, so a test can assert what was (not) refetched.
export function spyFetch(inner: typeof fetch): SpyFetch {
  const keys: Array<string> = [];

  const handler = (input: Parameters<typeof fetch>[0], init?: RequestInit): Promise<Response> => {
    keys.push(requestKey(input, init));

    return inner(input, init);
  };

  const count = (method: string, path: string): number =>
    keys.filter((key) => key === `${method} /v2${path}`).length;

  return { fetch: Object.assign(handler, { preconnect: () => undefined }), count };
}
