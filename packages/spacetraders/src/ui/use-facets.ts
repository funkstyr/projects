import { useCallback, useMemo } from "react";
import type { Column, ColumnFiltersState } from "@tanstack/react-table";

import { facetColumnId, facetValues } from "./table-columns";
import type { Facet } from "./table-columns";
import type { StFeatures } from "./table-features";

type FacetOption = { value: string; label: string; count: number };

type Facets<T extends object> = {
  // The URL's chosen values that the data has (others are ignored, not removed).
  chosen: Readonly<Record<string, ReadonlyArray<string>>>;
  columnFilters: ColumnFiltersState;
  // A facet's chips: every value in the data, counted under the other filters.
  optionsOf: (
    facet: Facet<T>,
    column: Column<StFeatures, T> | undefined,
  ) => ReadonlyArray<FacetOption>;
};

export function useFacets<T extends object>(
  data: ReadonlyArray<T>,
  facets: ReadonlyArray<Facet<T>>,
  fromUrl: Readonly<Record<string, ReadonlyArray<string>>>,
): Facets<T> {
  const known = useMemo(
    () => new Map(facets.map((facet) => [facet.id, facetValues(data, facet)])),
    [data, facets],
  );

  const chosen = useMemo(
    () =>
      Object.fromEntries(
        facets.map((facet) => {
          const values = known.get(facet.id) ?? [];

          return [facet.id, (fromUrl[facet.id] ?? []).filter((value) => values.includes(value))];
        }),
      ),
    [facets, known, fromUrl],
  );

  const columnFilters = useMemo(
    () =>
      facets.flatMap((facet) => {
        const values = chosen[facet.id] ?? [];

        return values.length === 0 ? [] : [{ id: facetColumnId(facet.id), value: values }];
      }),
    [facets, chosen],
  );

  const optionsOf = useCallback(
    (facet: Facet<T>, column: Column<StFeatures, T> | undefined) => {
      const counts = column?.getFacetedUniqueValues();

      return (known.get(facet.id) ?? []).map((value) => ({
        value,
        label: facet.valueLabel?.(value) ?? value,
        count: counts?.get(value) ?? 0,
      }));
    },
    [known],
  );

  return { chosen, columnFilters, optionsOf };
}
