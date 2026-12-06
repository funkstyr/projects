import type { JSX } from "react";

import type { GlyphProps } from "./item-glyphs";

// Mob drops on the same 24×24 grid as item-glyphs.tsx, tinted with their material's colour.

// Two crossed bones, knobbed at each end; the shafts are outlined like every other glyph.
const SHAFTS = "M6.5 5.5 18.5 17.5M17.5 5.5 5.5 17.5";

export function BonesGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g fill={color}>
      <path d={SHAFTS} fill="none" strokeWidth={3.8} strokeLinecap="round" />
      <path
        d={SHAFTS}
        fill="none"
        stroke={color}
        strokeOpacity={1}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <circle cx={5.2} cy={5.8} r={1.6} />
      <circle cx={6.8} cy={4.2} r={1.6} />
      <circle cx={18.8} cy={4.2} r={1.6} />
      <circle cx={17.2} cy={5.8} r={1.6} />
      <circle cx={5.2} cy={18.2} r={1.6} />
      <circle cx={6.8} cy={19.8} r={1.6} />
      <circle cx={18.8} cy={19.8} r={1.6} />
      <circle cx={17.2} cy={18.2} r={1.6} />
    </g>
  );
}

// A stretched pelt: a body with four splayed legs.
export function HideGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path
        d="M9 4.5h6l1 3 3.5-1.5-1 4 1 4 1 4-3.5-1.5-1 3H9l-1-3-3.5 1.5 1-4-1-4 1-4L8 7.5Z"
        fill={color}
      />
      <path d="M12 7v10" fill="none" strokeWidth={0.6} strokeDasharray="1 1" />
    </g>
  );
}
