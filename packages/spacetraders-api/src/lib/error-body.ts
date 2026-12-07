import { type } from "arktype";

// The JSON body of a failed SpaceTraders call. Parsed in configure.ts's error interceptor; kept in
// its own module (and chunk) so the apps' arktype precompile sees no other reads beside it
// (ADR 0013).
export const errorBodySchema = type({
  error: { message: "string", "code?": "number", "data?": "object" },
});

export type ErrorBody = typeof errorBodySchema.infer;

// A non-JSON error body (a gateway's HTML or text) reaches the interceptor as its text.
export const errorTextSchema = type("string");
