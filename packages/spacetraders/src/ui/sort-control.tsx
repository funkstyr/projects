import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";

import { Button } from "@projects/core-ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";

type SortOption = { value: string; label: string };

export type SortState = { id: string; desc: boolean } | null;

const NONE = "none";

type SortControlProps = {
  options: ReadonlyArray<SortOption>;
  sort: SortState;
  onSort: (next: SortState) => void;
};

// Below the sm breakpoint the header row is hidden, so sorting moves here.
export function SortControl({ options, sort, onSort }: SortControlProps): ReactElement {
  const items = useMemo(() => [{ value: NONE, label: "Default order" }, ...options], [options]);

  const pick = useCallback(
    (next: string | null) =>
      onSort(next === null || next === NONE ? null : { id: next, desc: false }),
    [onSort],
  );

  const flip = useCallback(() => {
    if (sort !== null) {
      onSort({ id: sort.id, desc: !sort.desc });
    }
  }, [sort, onSort]);

  return (
    <div className="flex items-center gap-2 sm:hidden">
      <div className="w-44">
        <Select items={items} value={sort?.id ?? NONE} onValueChange={pick}>
          <SelectTrigger aria-label="Sort by">
            <SelectValue />
          </SelectTrigger>

          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={sort === null}
        aria-label={sort?.desc === true ? "Sort descending" : "Sort ascending"}
        onClick={flip}
      >
        {sort?.desc === true ? (
          <ArrowDownIcon aria-hidden="true" />
        ) : (
          <ArrowUpIcon aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
