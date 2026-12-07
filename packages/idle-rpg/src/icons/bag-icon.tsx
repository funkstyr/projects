import type { JSX } from "react";

// A drawstring bag in the text color, for the phone's jump to the Inventory.
export function BagIcon({ className }: { className?: string }): JSX.Element {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 4h6l-1.5 3h-3z" />
      <path d="M10.5 7C6 9 4 13 4 16.5 4 19.5 6 21 12 21s8-1.5 8-4.5C20 13 18 9 13.5 7" />
    </svg>
  );
}
