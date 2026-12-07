import type { AnySchema } from "@tanstack/react-router";
import { type } from "arktype";

import type { SearchParams } from "@projects/spacetraders/spacetraders-app";

const searchValue = type("string | number");

// The router's parsed search as SpaceTraders' tables read it: text and numbers only (the tables
// write nothing else), anything else in the URL dropped.
export function stSearchParams(search: AnySchema): SearchParams {
  return Object.fromEntries(
    Object.entries(search).flatMap(([key, value]) => {
      const parsed = searchValue(value);

      return parsed instanceof type.errors ? [] : [[key, parsed] as const];
    }),
  );
}
