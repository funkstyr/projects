import { client } from "../gen/client.gen";
import { rateLimitedFetch } from "./rate-limit";

export const SPACETRADERS_BASE_URL = "https://api.spacetraders.io/v2";

const FALLBACK_MESSAGE = "Something went wrong talking to SpaceTraders.";

export type ConfigureOptions = {
  getToken: () => string | undefined;
  fetch?: typeof fetch;
};

let statusInterceptorId: number | undefined;

export function configureSpaceTraders(options: ConfigureOptions): void {
  // The fetch client throws the parsed body, which has no HTTP status. Add the
  // status, and wrap a non-JSON body, so callers can tell a 401 from a 4xxx game
  // code. Registered once: the client is a module singleton.
  statusInterceptorId ??= client.interceptors.error.use((error, response) => {
    if (response === undefined) {
      return error;
    }

    if (error instanceof Object) {
      return Object.assign({}, error, { status: response.status });
    }

    return {
      error: { message: [error].join(""), code: undefined },
      status: response.status,
    };
  });

  client.setConfig({
    baseUrl: SPACETRADERS_BASE_URL,
    auth: () => options.getToken(),
    fetch: rateLimitedFetch(options.fetch ?? globalThis.fetch),
  });
}

type SpaceTradersErrorBody = {
  error?: { message?: string; code?: number | undefined };
  code?: number;
  status?: number;
};

type ApiErrorInput = Error | SpaceTradersErrorBody | null | undefined;

export function apiErrorMessage(error: ApiErrorInput): string {
  if (error instanceof Error) {
    return error.message === "" ? FALLBACK_MESSAGE : error.message;
  }

  const message = error?.error?.message;

  return message === undefined || message === "" ? FALLBACK_MESSAGE : message;
}

export function apiErrorCode(error: ApiErrorInput): number | undefined {
  if (error instanceof Error) {
    return undefined;
  }

  return error?.error?.code ?? error?.code;
}

export function apiErrorStatus(error: ApiErrorInput): number | undefined {
  if (error instanceof Error) {
    return undefined;
  }

  return error?.status;
}

export function isSpaceTradersQueryKey(key: ReadonlyArray<unknown>): boolean {
  const first = key[0];

  return first instanceof Object && "baseUrl" in first && first.baseUrl === SPACETRADERS_BASE_URL;
}
