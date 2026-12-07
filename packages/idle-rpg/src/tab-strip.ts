// A Tabs list that scrolls sideways in one row instead of wrapping, for a phone. Its rule is an
// inset shadow, not a border, so the selected tab's underline isn't clipped by the scroll box.
export const TAB_STRIP =
  "flex-nowrap overflow-x-auto overscroll-x-contain border-b-0 shadow-[inset_0_-1px_0_var(--color-border)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

// A tab in a TAB_STRIP: kept whole, never squeezed, and sitting on the strip's rule.
export const STRIP_TAB = "mb-0 shrink-0 whitespace-nowrap";
