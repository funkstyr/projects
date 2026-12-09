import { isValiError } from "valibot";

import { client } from "../gen/client.gen";
import { isErrorBody, isErrorText } from "./error-body";
import type { ErrorBody } from "./error-body";
import { rateLimitedFetch } from "./rate-limit";
import { responseErrorOf } from "./response-error";

export const SPACETRADERS_BASE_URL = "https://api.spacetraders.io/v2";

const FALLBACK_MESSAGE = "Something went wrong talking to SpaceTraders.";

// A non-JSON body is shown only when it reads as a short message, not a gateway's HTML page.
const MAX_TEXT_MESSAGE = 200;

export type ConfigureOptions = {
  getToken: () => string | undefined;
  fetch?: typeof fetch;
  // Called with the request whenever the API answers HTTP 401 (a token the reset invalidated).
  onUnauthorized?: (request: Request) => void;
};

const UNAUTHORIZED = 401;

// What every failed SpaceTraders call throws: the HTTP status, the body's game code and
// message (or the body text), and the body's `error.data`.
export class SpaceTradersApiError extends Error {
  override readonly name = "SpaceTradersApiError";

  readonly status: number;

  readonly code: number | undefined;

  readonly data: object | undefined;

  constructor(status: number, body: ErrorBody["error"] | undefined) {
    super(body === undefined || body.message === "" ? FALLBACK_MESSAGE : body.message);
    this.status = status;
    this.code = body?.code;
    this.data = body?.data;
  }
}

let current: ConfigureOptions | undefined;

let errorInterceptorId: number | undefined;

export function configureSpaceTraders(options: ConfigureOptions): void {
  current = options;

  // The fetch client throws the parsed body (a plain object, or the text of a non-JSON body),
  // which has no HTTP status. Throw a SpaceTradersApiError instead, so callers can tell a 401
  // from a 4xxx game code and error toasts get a message. Registered once: the client is a
  // module singleton.
  errorInterceptorId ??= client.interceptors.error.use((error, response, request) => {
    if (isValiError(error)) {
      return responseErrorOf(error);
    }

    if (response === undefined) {
      return error;
    }

    if (response.status === UNAUTHORIZED && request !== undefined) {
      current?.onUnauthorized?.(request);
    }

    if (isErrorBody(error)) {
      return new SpaceTradersApiError(response.status, error.error);
    }

    if (isErrorText(error) && error.length <= MAX_TEXT_MESSAGE && !error.includes("<")) {
      return new SpaceTradersApiError(response.status, { message: error });
    }

    return new SpaceTradersApiError(response.status, undefined);
  });

  client.setConfig({
    baseUrl: SPACETRADERS_BASE_URL,
    auth: () => current?.getToken(),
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
  if (error instanceof SpaceTradersApiError) {
    return error.code;
  }

  if (error instanceof Error) {
    return undefined;
  }

  return error?.error?.code ?? error?.code;
}

export function apiErrorStatus(error: ApiErrorInput): number | undefined {
  if (error instanceof SpaceTradersApiError) {
    return error.status;
  }

  if (error instanceof Error) {
    return undefined;
  }

  return error?.status;
}

export function isSpaceTradersQueryKey(key: ReadonlyArray<unknown>): boolean {
  const first = key[0];

  return first instanceof Object && "baseUrl" in first && first.baseUrl === SPACETRADERS_BASE_URL;
}
