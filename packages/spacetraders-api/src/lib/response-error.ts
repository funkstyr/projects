import { getDotPath } from "valibot";
import type { GenericSchema, GenericSchemaAsync, ValiError } from "valibot";

// What a call throws when the API answers 2xx with a body the spec doesn't allow (the SDK
// validates every response): the first issue's path and message, so the page says which field
// changed instead of reading `undefined` deep in a render.
export class SpaceTradersResponseError extends Error {
  override readonly name = "SpaceTradersResponseError";
}

// The SDK's validator failure, as the client's error interceptor receives it.
export function responseErrorOf(
  error: ValiError<GenericSchema | GenericSchemaAsync>,
): SpaceTradersResponseError {
  const [issue] = error.issues;
  const path = getDotPath(issue);
  const detail = path === null ? error.message : `${path}: ${error.message}`;

  return new SpaceTradersResponseError(
    `SpaceTraders sent a response this app can't read (${detail}).`,
  );
}
