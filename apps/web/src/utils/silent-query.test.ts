import { expect, it } from "vitest";

import { isSilentQuery } from "./silent-query";

it("is silent only when the query's meta says so", () => {
  expect(isSilentQuery({ meta: { silent: true } })).toBe(true);
  expect(isSilentQuery({ meta: { silent: false } })).toBe(false);
  expect(isSilentQuery({ meta: {} })).toBe(false);
  expect(isSilentQuery({ meta: undefined })).toBe(false);
});
