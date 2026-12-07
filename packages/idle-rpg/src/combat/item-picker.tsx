import { useCallback } from "react";
import type { JSX } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";

type ItemPickerProps<Id extends string> = {
  // The Select's name, read by agents: "Food" or "Ammunition".
  label: string;
  value: Id;
  options: Array<{ value: Id; label: string }>;
  isOption: (id: string) => id is Id;
  onChange: (id: Id) => void;
};

// The one Item a Fight burns of a kind: the Food it eats, or the Ammunition it fires.
export function ItemPicker<Id extends string>({
  label,
  value,
  options,
  isOption,
  onChange,
}: ItemPickerProps<Id>): JSX.Element {
  const handleValueChange = useCallback(
    (next: string | null) => {
      if (next !== null && isOption(next)) {
        onChange(next);
      }
    },
    [isOption, onChange],
  );

  return (
    <Select items={options} value={value} onValueChange={handleValueChange}>
      <div className="grid gap-1 text-sm">
        <SelectLabel className="text-muted-foreground">{label}</SelectLabel>

        <SelectTrigger className="w-full @xl:w-80">
          <SelectValue className="min-w-0 truncate text-left" />
        </SelectTrigger>
      </div>

      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
