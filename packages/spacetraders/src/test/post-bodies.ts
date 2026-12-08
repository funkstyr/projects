type PostSpy = { fetch: typeof fetch; bodies: Array<unknown> };

// Records the JSON body of each POST (undefined for one sent without a body) before passing the
// request on.
export function postBodies(inner: typeof fetch): PostSpy {
  const bodies: Array<unknown> = [];

  const handler = async (
    input: Parameters<typeof fetch>[0],
    init?: RequestInit,
  ): Promise<Response> => {
    const request = new Request(input, init);

    if (request.method === "POST") {
      const text = await request.clone().text();

      bodies.push(text === "" ? undefined : JSON.parse(text));
    }

    return inner(request);
  };

  return { fetch: Object.assign(handler, { preconnect: () => undefined }), bodies };
}
