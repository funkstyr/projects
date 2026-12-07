import { client } from "../gen/client.gen";
import { rateLimitedFetch } from "./rate-limit";

export const SPACETRADERS_BASE_URL = "https://api.spacetraders.io/v2";

const FALLBACK_MESSAGE = "Something went wrong talking to SpaceTraders.";

export type ConfigureOptions = {
  getToken: () => string | undefined;
  fetch?: typeof fetch;
};

export function configureSpaceTraders(options: ConfigureOptions): void {
  client.setConfig({
    baseUrl: SPACETRADERS_BASE_URL,
    auth: () => options.getToken(),
    fetch: rateLimitedFetch(options.fetch ?? globalThis.fetch),
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function errorBody(error: unknown): Record<string, unknown> | undefined {
  if (!isRecord(error)) {
    return undefined;
  }

  const body = error["error"];

  return isRecord(body) ? body : undefined;
}

export function apiErrorMessage(error: unknown): string {
  const message = errorBody(error)?.["message"];

  if (typeof message === "string" && message !== "") {
    return message;
  }

  if (error instanceof Error && error.message !== "") {
    return error.message;
  }

  return FALLBACK_MESSAGE;
}

export function apiErrorCode(error: unknown): number | undefined {
  const code = errorBody(error)?.["code"];

  if (typeof code === "number") {
    return code;
  }

  if (!isRecord(error)) {
    return undefined;
  }

  const direct = error["code"] ?? error["status"];

  return typeof direct === "number" ? direct : undefined;
}

export function isSpaceTradersQueryKey(key: ReadonlyArray<unknown>): boolean {
  const first = key[0];

  return isRecord(first) && first["baseUrl"] === SPACETRADERS_BASE_URL;
}
