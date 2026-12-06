import type { JSX } from "react";

import type { GlyphProps } from "./item-glyphs";

// Enchanted Items on the same 24×24 grid as item-glyphs.tsx. A staff takes its wood's colour
// and robes their cloth's; runes are stones edged in the Tier's metal colour.

const GLOW = "#b07cf0";
const STONE = "#8a8f96";
const TRIM = "#e6c86e";

// A wisp of essence: a teardrop flame with a bright core.
export function EssenceGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M12 2Q19 9 18 15a6 6 0 0 1-12 0Q5 9 12 2Z" fill={color} />
      <path d="M12 9q3 4 2.5 6.5a2.5 2.5 0 0 1-5 0Q9 13 12 9Z" fill="#fff" fillOpacity={0.6} />
    </g>
  );
}

// Two rune stones, edged in the metal and carved with a glowing mark.
export function RunesGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M3 9 9 6l5 3-1 7-6 2-4-3Z" fill={STONE} stroke={color} strokeWidth={1.5} />
      <path d="m12 12 6-3 4 3-1 7-5 2-4-3Z" fill={STONE} stroke={color} strokeWidth={1.5} />
      <path d="M8 9v6m-2-3h4M17 12.5v5l2-2.5" fill="none" stroke={GLOW} strokeWidth={1.25} />
    </g>
  );
}

export function StaffGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path
        d="M5 22 16 7"
        fill="none"
        stroke={color}
        strokeOpacity={1}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path d="M15 7.5Q14 3 18 2q4 1 3 5-2 2-6 .5Z" fill={color} />
      <circle cx={18} cy={4.75} r={2} fill={GLOW} />
    </g>
  );
}

export function HoodGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M12 2q8 4 8 13v6h-4l-1-7q-1-2-3-2t-3 2l-1 7H4v-6q0-9 8-13Z" fill={color} />
      <path d="M8 21l1-7q1-2 3-2t3 2l1 7" fill="none" stroke={TRIM} strokeWidth={1} />
    </g>
  );
}

export function LeggingsGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M6 3h12l1.5 18H14l-2-10-2 10H4.5Z" fill={color} />
      <path d="M6 5.5h12M5 19h5M14 19h5" fill="none" stroke={TRIM} strokeWidth={1} />
    </g>
  );
}

// A long robe, flared to the hem, with a trimmed collar and hem.
export function RobeGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path
        d="M8 2.5 3 6l1 5 3-1-2 11.5h14L17 10l3 1 1-5-5-3.5q-1.5 2.5-4 2.5T8 2.5Z"
        fill={color}
      />
      <path
        d="M8 2.5q1.5 2.5 4 2.5t4-2.5M5.5 20.5h13M12 5v15"
        fill="none"
        stroke={TRIM}
        strokeWidth={1}
      />
    </g>
  );
}
