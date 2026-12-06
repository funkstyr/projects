import type { JSX } from "react";

import type { GlyphProps } from "./item-glyphs";

// Fletched Items on the same 24×24 grid as item-glyphs.tsx. A bow takes its wood's colour;
// arrows and leathers take their Tier's metal colour, on wooden shafts and brown leather.

const SHAFT = "#8b5a2b";
const FLETCH = "#ece3cf";
const LEATHER = "#8a5a32";
const STRING = "#e9e4d4";

export function BowGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path
        d="M6 2.5Q19 5 19 12T6 21.5"
        fill="none"
        stroke={color}
        strokeOpacity={1}
        strokeWidth={2.75}
        strokeLinecap="round"
      />
      <path d="M6 2.5v19" fill="none" stroke={STRING} strokeOpacity={1} strokeWidth={0.9} />
      <path d="M17.5 10.5h3v3h-3Z" fill={SHAFT} />
    </g>
  );
}

// Three arrows in a fan: metal heads, wooden shafts, pale fletching.
export function ArrowsGlyph({ color }: GlyphProps): JSX.Element {
  const shafts = ["M4 20 18 6", "M6 21.5 20.5 12", "M2.5 18 12 3.5"];

  return (
    <g>
      {shafts.map((d) => (
        <path
          key={d}
          d={d}
          fill="none"
          stroke={SHAFT}
          strokeOpacity={1}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      ))}

      <path d="m16 4 5-1.5L19.5 7.5ZM18.5 10.5l3.5 1-3.5 2.5ZM10 2.5l3.5-1-.5 4Z" fill={color} />

      <path d="M2 17.5 5 21 3 21.5ZM4 19.5l3.5 2.5-2 .5ZM1.5 16l1.5 4-1.5-.5Z" fill={FLETCH} />
    </g>
  );
}

type Stud = readonly [number, number];

const COWL_STUDS: ReadonlyArray<Stud> = [
  [12, 6.5],
  [7.5, 9.5],
  [16.5, 9.5],
  [6, 17],
  [18, 17],
];

const CHAPS_STUDS: ReadonlyArray<Stud> = [
  [8, 6],
  [12, 6],
  [16, 6],
  [7.5, 15],
  [16.5, 15],
];

const BODY_STUDS: ReadonlyArray<Stud> = [
  [9, 9],
  [15, 9],
  [12, 12.5],
  [9, 16],
  [15, 16],
];

// Studs in the metal's colour, at these points of a leather piece.
function Studs({ color, at }: { color: string; at: ReadonlyArray<Stud> }) {
  return (
    <g>
      {at.map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={y} r={1.25} fill={color} />
      ))}
    </g>
  );
}

export function CowlGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M4 21v-8q0-10 8-10t8 10v8h-4v-7q-1-3-4-3t-4 3v7Z" fill={LEATHER} />
      <Studs color={color} at={COWL_STUDS} />
    </g>
  );
}

export function ChapsGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path d="M6 3h12l1.5 18H14l-2-9.5L10 21H4.5Z" fill={LEATHER} />
      <Studs color={color} at={CHAPS_STUDS} />
    </g>
  );
}

export function BodyGlyph({ color }: GlyphProps): JSX.Element {
  return (
    <g>
      <path
        d="M8 3 3 6l.5 5.5L6 12l.5 9h11l.5-9 2.5-.5L21 6l-5-3q-1.5 2.5-4 2.5T8 3Z"
        fill={LEATHER}
      />
      <Studs color={color} at={BODY_STUDS} />
    </g>
  );
}
