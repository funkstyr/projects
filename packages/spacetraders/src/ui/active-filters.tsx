import { useCallback } from "react";
import type { ReactElement } from "react";
import { XIcon } from "lucide-react";

import { Button } from "@projects/core-ui/button";

import { CHIP_CLASS } from "./facet-chips";

// One active filter: a facet value, or the search (facetId null).
export type ActiveFilter = { facetId: string | null; value: string; label: string };

type RemoveChipProps = { filter: ActiveFilter; onRemove: (filter: ActiveFilter) => void };

function RemoveChip({ filter, onRemove }: RemoveChipProps): ReactElement {
  const remove = useCallback(() => onRemove(filter), [onRemove, filter]);

  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      aria-label={`Remove ${filter.label}`}
      className={CHIP_CLASS}
      onClick={remove}
    >
      {filter.label}
      <XIcon aria-hidden="true" />
    </Button>
  );
}

type ActiveFiltersProps = {
  filters: ReadonlyArray<ActiveFilter>;
  shown: number;
  total: number;
  onRemove: (filter: ActiveFilter) => void;
  onClearAll: () => void;
};

// The result count (announced politely) and, while filters are on, one removable chip each
// and Clear all.
export function ActiveFilters({
  filters,
  shown,
  total,
  onRemove,
  onClearAll,
}: ActiveFiltersProps): ReactElement {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <output aria-live="polite" className="text-muted-foreground mr-1 tabular-nums">
        {shown} of {total}
      </output>

      {filters.map((filter) => (
        <RemoveChip
          key={`${filter.facetId ?? ""}:${filter.value}`}
          filter={filter}
          onRemove={onRemove}
        />
      ))}

      {filters.length === 0 ? null : (
        <Button type="button" variant="ghost" size="sm" className={CHIP_CLASS} onClick={onClearAll}>
          Clear all
        </Button>
      )}
    </div>
  );
}
