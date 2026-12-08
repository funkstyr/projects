import type { ReactElement } from "react";
import { SlidersHorizontalIcon } from "lucide-react";

import {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@projects/core-ui/sheet";

import { FacetChips } from "./facet-chips";

export type FacetGroup = {
  id: string;
  label: string;
  options: ReadonlyArray<{ value: string; label: string; count: number }>;
  chosen: ReadonlyArray<string>;
};

type FacetFiltersProps = {
  // Only facets with values in the data: one with none has no chips to show.
  groups: ReadonlyArray<FacetGroup>;
  onChange: (facetId: string, values: ReadonlyArray<string>) => void;
  // Rows the filters leave, and what they are ("ships"), for the sheet's button: "Show 2 ships".
  shown: number;
  name: string;
};

function FacetGroups({ groups, onChange }: Pick<FacetFiltersProps, "groups" | "onChange">) {
  return groups.map((group) => (
    <FacetChips
      key={group.id}
      id={group.id}
      label={group.label}
      options={group.options}
      chosen={group.chosen}
      onChange={onChange}
    />
  ));
}

// A table's facets. From 640px they're chip groups above the table. On a phone a long facet (a
// system's dozens of Traits) would push the rows several screens down, so they sit behind one
// Filters button, which counts the values chosen, in a bottom sheet. The sheet is as tall as its chips (up to nearly the full screen, the chips
// scrolling), so its Show button is always on screen. The active filters above
// the table stay visible either way.
export function FacetFilters({ groups, onChange, shown, name }: FacetFiltersProps): ReactElement {
  const on = groups.reduce((count, group) => count + group.chosen.length, 0);

  return (
    <>
      <div className="hidden flex-col gap-3 sm:flex">
        <FacetGroups groups={groups} onChange={onChange} />
      </div>

      <div className="sm:hidden">
        <Sheet>
          <SheetTrigger
            variant="outline"
            aria-label={on === 0 ? "Filters" : `Filters, ${on} on`}
            className="pointer-coarse:min-h-11"
          >
            <SlidersHorizontalIcon aria-hidden="true" />
            Filters
            {on === 0 ? null : <span className="tabular-nums">· {on}</span>}
          </SheetTrigger>

          <SheetContent className="gap-4">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
            </SheetHeader>

            <SheetBody className="flex flex-col gap-4">
              <FacetGroups groups={groups} onChange={onChange} />
            </SheetBody>

            <SheetClose variant="default" className="pointer-coarse:min-h-11">
              Show {shown} {name}
            </SheetClose>
          </SheetContent>
        </Sheet>
      </div>
    </>
  );
}
