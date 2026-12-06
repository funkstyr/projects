import { useCallback, useMemo } from "react";
import type { JSX } from "react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@projects/core-ui/select";

import { FOOD_HEAL, FOOD_IDS, isFoodId } from "../content/food";
import type { FoodId } from "../content/food";
import { ITEM_NAMES } from "../content/items";
import type { Save } from "../engine/engine";

type FoodPickerProps = {
  food: FoodId;
  items: Save["items"];
  onChange: (food: FoodId) => void;
};

// The one Food the next Fight eats.
export function FoodPicker({ food, items, onChange }: FoodPickerProps): JSX.Element {
  const options = useMemo(
    () =>
      FOOD_IDS.map((id) => ({
        value: id,
        label: `${ITEM_NAMES[id]} (heals ${FOOD_HEAL[id]}, ${items[id] ?? 0} held)`,
      })),
    [items],
  );

  const handleValueChange = useCallback(
    (next: string | null) => {
      if (next !== null && isFoodId(next)) {
        onChange(next);
      }
    },
    [onChange],
  );

  return (
    <Select items={options} value={food} onValueChange={handleValueChange}>
      <div className="grid gap-1 text-sm">
        <SelectLabel className="text-muted-foreground">Food</SelectLabel>

        <SelectTrigger className="w-full sm:w-80">
          <SelectValue />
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
