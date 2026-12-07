import { type } from "arktype";

// The JSON body of a failed SpaceTraders call. Only this module touches the arktype Types:
// configure.ts calls the guards, so the apps' precompile sees no Type there (ADR 0013). Its own
// build chunk keeps the generated client's reads out of a module that imports arktype.
const errorBodySchema = type({
  error: { message: "string", "code?": "number", "data?": "object" },
});

export type ErrorBody = typeof errorBodySchema.infer;

// A non-JSON error body (a gateway's HTML or text) reaches the interceptor as its text.
const errorTextSchema = type("string");

export function isErrorBody(thrown: unknown): thrown is ErrorBody {
  return errorBodySchema.allows(thrown);
}

export function isErrorText(thrown: unknown): thrown is string {
  return errorTextSchema.allows(thrown);
}
