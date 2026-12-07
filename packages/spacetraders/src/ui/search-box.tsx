import { useCallback, useEffect, useEffectEvent, useState } from "react";
import type { ChangeEvent, ReactElement } from "react";
import { SearchIcon, XIcon } from "lucide-react";

import { Button } from "@projects/core-ui/button";
import { Input } from "@projects/core-ui/input";

const DEBOUNCE_MS = 200;

type SearchBoxProps = {
  // What the table holds, for the label: "Search <name>".
  name: string;
  // The committed query (the URL's).
  value: string;
  onCommit: (query: string) => void;
};

// What is being typed, and the committed query it started from: once the committed query moves
// on (the commit landed, Back, Clear all) the box shows the committed one again.
type Draft = { text: string; base: string };

// A search box committed a moment after typing stops, with a clear button.
export function SearchBox({ name, value, onCommit }: SearchBoxProps): ReactElement {
  const [draft, setDraft] = useState<Draft | null>(null);

  const editing = draft?.base === value;
  const text = editing ? draft.text : value;

  const commit = useEffectEvent((query: string) => onCommit(query));

  useEffect(() => {
    if (!editing || draft.text === value) {
      return undefined;
    }

    const timer = setTimeout(() => commit(draft.text), DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [editing, draft, value]);

  const change = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => setDraft({ text: event.target.value, base: value }),
    [value],
  );

  const clear = useCallback(() => {
    setDraft(null);
    onCommit("");
  }, [onCommit]);

  return (
    <div className="relative w-full sm:max-w-xs">
      <SearchIcon
        aria-hidden="true"
        className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2"
      />

      <Input
        type="search"
        aria-label={`Search ${name}`}
        placeholder={`Search ${name}`}
        value={text}
        onChange={change}
        className="pr-9 pl-7 pointer-coarse:min-h-11 [&::-webkit-search-cancel-button]:hidden"
      />

      {text === "" ? null : (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Clear search"
          className="absolute top-1/2 right-0.5 -translate-y-1/2 pointer-coarse:size-11"
          onClick={clear}
        >
          <XIcon aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
