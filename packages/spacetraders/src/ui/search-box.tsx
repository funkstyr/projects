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

// What is being typed, and the query last committed from it (null until a commit, and again once
// that commit comes back as the value).
type Draft = { text: string; committed: string | null };

// A search box committed a moment after typing stops, with a clear button. Keys typed while a
// commit is on its way are kept; any other change of the value (Back, Clear all) replaces the text.
export function SearchBox({ name, value, onCommit }: SearchBoxProps): ReactElement {
  const [draft, setDraft] = useState<Draft | null>(null);

  // The value as last rendered: a change is either our commit landing or a change from elsewhere.
  const [seen, setSeen] = useState(value);

  if (value !== seen) {
    setSeen(value);

    const landed = draft?.committed === value && draft.text !== value;

    setDraft(landed ? { text: draft.text, committed: null } : null);
  }

  const text = draft?.text ?? value;

  const commit = useEffectEvent((query: string) => {
    onCommit(query);
    setDraft({ text: query, committed: query });
  });

  useEffect(() => {
    if (draft === null || draft.text === value || draft.text === draft.committed) {
      return undefined;
    }

    const timer = setTimeout(() => commit(draft.text), DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [draft, value]);

  const change = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;

    setDraft((previous) => ({ text: next, committed: previous?.committed ?? null }));
  }, []);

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
