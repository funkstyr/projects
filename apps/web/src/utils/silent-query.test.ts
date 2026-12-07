import { expect, it, vi } from "vitest";

import { isSilentQuery, unlessSilent } from "./silent-query";

it("is silent only when the query's meta says so", () => {
  expect(isSilentQuery({ meta: { silent: true } })).toBe(true);
  expect(isSilentQuery({ meta: { silent: false } })).toBe(false);
  expect(isSilentQuery({ meta: {} })).toBe(false);
  expect(isSilentQuery({ meta: undefined })).toBe(false);
});

it("runs the error handler for loud queries and skips silent ones", () => {
  const handler = vi.fn<(error: Error, query: { meta?: { silent: boolean } }) => void>();
  const onError = unlessSilent(handler);

  onError(new Error("loud"), { meta: { silent: false } });
  onError(new Error("quiet"), { meta: { silent: true } });

  expect(handler).toHaveBeenCalledTimes(1);
  expect(handler.mock.calls[0]?.[0].message).toBe("loud");
});
