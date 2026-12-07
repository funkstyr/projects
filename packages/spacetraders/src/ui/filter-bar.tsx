import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";

type FilterOption = { value: string; label: string };

export type Filter<T> = {
  id: string;
  label: string;
  options: Array<FilterOption>;
  match: (row: T, value: string) => boolean;
};

export const ALL = "all";

type FilterSelectProps<T> = {
  filter: Filter<T>;
  value: string;
  onChange: (id: string, value: string) => void;
};

function FilterSelect<T>({ filter, value, onChange }: FilterSelectProps<T>): ReactElement {
  const { id, label, options } = filter;

  const items = useMemo(
    () => [{ value: ALL, label: `All ${label}` }, ...options],
    [label, options],
  );

  const pick = useCallback((next: string | null) => onChange(id, next ?? ALL), [id, onChange]);

  return (
    <div className="w-40">
      <Select items={items} value={value} onValueChange={pick}>
        <SelectTrigger aria-label={label}>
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
  );
}

type FilterBarProps<T> = {
  filters: ReadonlyArray<Filter<T>>;
  values: Readonly<Record<string, string>>;
  onChange: (id: string, value: string) => void;
};

export function FilterBar<T>({ filters, values, onChange }: FilterBarProps<T>): ReactElement {
  return (
    <div className="flex flex-wrap gap-2">
      {filters.map((filter) => (
        <FilterSelect
          key={filter.id}
          filter={filter}
          value={values[filter.id] ?? ALL}
          onChange={onChange}
        />
      ))}
    </div>
  );
}
