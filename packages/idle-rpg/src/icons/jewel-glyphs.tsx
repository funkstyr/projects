import type { JSX } from "react";

import type { GlyphProps } from "./item-glyphs";

// Gems and jewellery on the same 24×24 grid as item-glyphs.tsx. Gems take their stone's colour;
// jewellery its setting's (silver to star gold), each set with the same blue cut gem.

const STONE = "#3fb6c9";
const SHINE = "#fff";

// A rough gem: an uneven lump, one face catching the light.
export function GemGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M5 9 10 4h5l5 6-3 9H8L4 15Z" fill={color} />
      <path d="M10 4 8 10l4 3 5-3-2-6Z" fill={SHINE} fillOpacity={0.3} />
    </g>
  );
}

// A cut gem: a brilliant, table and facets drawn.
export function CutGemGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M3 9 7 4h10l4 5-9 11Z" fill={color} />
      <path
        d="M3 9h18M7 4l3 5 2-5 2 5 3-5M10 9l2 11 2-11"
        fill="none"
        stroke={SHINE}
        strokeOpacity={0.5}
        strokeWidth={1}
      />
    </g>
  );
}

// A band with a stone set on top.
export function RingGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <circle cx={12} cy={14.5} r={6} fill="none" stroke={color} strokeWidth={2.5} />
      <path d="m9 6.5 3-3.5 3 3.5-3 3Z" fill={STONE} />
    </g>
  );
}

// A chain hung with a pendant stone.
export function AmuletGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M4 3q8 13 16 0" fill="none" stroke={color} strokeWidth={1.75} />
      <path d="M12 11.5 16 15l-4 6-4-6Z" fill={color} />
      <path d="m12 13.5 2 2-2 3-2-3Z" fill={STONE} />
    </g>
  );
}

// A charm: a star-shaped token on a short loop, the stone at its heart.
export function CharmGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <circle cx={12} cy={4.5} r={2} fill="none" stroke={color} strokeWidth={1.5} />
      <path d="m12 6.5 2 4.5 5 .5-3.8 3.3 1.2 5L12 17.2 7.6 19.8l1.2-5L5 11.5l5-.5Z" fill={color} />
      <circle cx={12} cy={13.5} r={1.75} fill={STONE} />
    </g>
  );
}
