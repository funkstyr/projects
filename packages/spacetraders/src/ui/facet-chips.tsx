import { useCallback, useMemo } from "react";
import type { ReactElement } from "react";

import { Toggle } from "@projects/core-ui/toggle";

// Chips: 44px tall on a touch screen, wrapping on a phone.
export const CHIP_CLASS =
  "h-7 gap-1.5 px-2 data-pressed:bg-primary data-pressed:text-primary-foreground data-pressed:border-primary pointer-coarse:min-h-11";

type FacetChipProps = {
  value: string;
  label: string;
  count: number;
  pressed: boolean;
  onToggle: (value: string, pressed: boolean) => void;
};

function FacetChip({ value, label, count, pressed, onToggle }: FacetChipProps): ReactElement {
  const toggle = useCallback((next: boolean) => onToggle(value, next), [onToggle, value]);

  return (
    <Toggle
      variant="outline"
      size="sm"
      pressed={pressed}
      onPressedChange={toggle}
      className={CHIP_CLASS}
    >
      {label} <span className="font-normal tabular-nums">{count}</span>
    </Toggle>
  );
}

type FacetChipsProps = {
  id: string;
  label: string;
  // Every value the facet has in the data, with how many rows the other filters leave for it.
  options: ReadonlyArray<{ value: string; label: string; count: number }>;
  chosen: ReadonlyArray<string>;
  onChange: (facetId: string, values: ReadonlyArray<string>) => void;
};

// One facet: a fieldset (a group named by its legend) of toggle chips, several may be on.
export function FacetChips({
  id,
  label,
  options,
  chosen,
  onChange,
}: FacetChipsProps): ReactElement {
  const toggle = useCallback(
    (value: string, pressed: boolean) =>
      onChange(
        id,
        pressed ? [...chosen, value] : chosen.filter((candidate) => candidate !== value),
      ),
    [id, chosen, onChange],
  );

  const pressed = useMemo(() => new Set(chosen), [chosen]);

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="text-muted-foreground mb-1 p-0 text-xs">{label}</legend>

      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <FacetChip
            key={option.value}
            value={option.value}
            label={option.label}
            count={option.count}
            pressed={pressed.has(option.value)}
            onToggle={toggle}
          />
        ))}
      </div>
    </fieldset>
  );
}
