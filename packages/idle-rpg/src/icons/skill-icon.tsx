import type { JSX } from "react";

import type { SkillId } from "../content/skills";

const ROCK = "#8a8f96";
const WOOD = "#8b5a2b";
const STEEL = "#9db0c2";
const IRON = "#5f6870";
const EMBER = "#f08a3c";
const BOBBER = "#e0483a";
const BARK = "#6b4423";
const LEAF = "#4f8f3a";
const ARCANE = "#b07cf0";

function MiningGlyph(): JSX.Element {
  return (
    <g>
      <path d="M2 21 4.5 15.5 9 13l4.5 2 2 6Z" fill={ROCK} />
      <path
        d="m8.5 18 10.5-12"
        stroke={WOOD}
        strokeOpacity={1}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path d="M8.5 6.5Q15 0 22.5 4.5l-.5 2Q15 3 10 8Z" fill={STEEL} />
    </g>
  );
}

function SmithingGlyph(): JSX.Element {
  return (
    <g>
      <path
        d="M2 8.5h13.5q4 0 6.5-2.5v3.5q-2.5 2.5-6 2.5h-1l-1.5 3H9L7.5 12H6Q3 12 2 8.5Z"
        fill={IRON}
      />
      <path d="M9 15h4.5v2.5H9Z" fill={IRON} />
      <path d="M6 17.5h10.5V21H6Z" fill={IRON} />
      <circle cx={9} cy={4.5} r={1} fill={EMBER} stroke="none" />
      <circle cx={13} cy={3} r={0.8} fill={EMBER} stroke="none" />
      <circle cx={16} cy={5} r={0.7} fill={EMBER} stroke="none" />
    </g>
  );
}

function FishingGlyph(): JSX.Element {
  return (
    <g>
      <path
        d="M12 1.5v3.5m0 5v6.5a4 4 0 0 1-8 0L6 15"
        fill="none"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeOpacity={0.9}
      />
      <circle cx={12} cy={7.5} r={2.5} fill={BOBBER} />
      <path d="M14 21q2-1.5 4 0t4 0" fill="none" strokeWidth={1.25} strokeLinecap="round" />
    </g>
  );
}

function CookingGlyph(): JSX.Element {
  return (
    <g>
      <path d="M4 10.5h16V16q0 4-4 4H8q-4 0-4-4Z" fill={IRON} />
      <path d="M2.5 9h19v2h-19Z" fill={IRON} />
      <path
        d="M8 2.5q-1.5 1.5 0 3t0 3m4-6q-1.5 1.5 0 3t0 3m4-6q-1.5 1.5 0 3t0 3"
        fill="none"
        strokeWidth={1.2}
        strokeLinecap="round"
      />
      <path d="M10 21.5q2-2.5 4 0Z" fill={EMBER} stroke="none" />
    </g>
  );
}

// A tree with an axe bitten into its trunk.
function WoodcuttingGlyph(): JSX.Element {
  return (
    <g>
      <path d="M12 2.5 19 11h-3l3.5 4.5h-15L8 11H5Z" fill={LEAF} />
      <path d="M10.5 15.5h3V21h-3Z" fill={BARK} />
      <path
        d="m14 17.5 7-5"
        stroke={WOOD}
        strokeOpacity={1}
        strokeWidth={1.75}
        strokeLinecap="round"
      />
      <path d="m12.5 15.5 2.5-1.5 1 3-2.5 1Z" fill={STEEL} />
    </g>
  );
}

// A drawn bow with an arrow nocked.
function FletchingGlyph(): JSX.Element {
  return (
    <g>
      <path
        d="M7 2.5Q18 6 18 12T7 21.5"
        fill="none"
        stroke={WOOD}
        strokeOpacity={1}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <path d="M7 2.5 3 12l4 9.5" fill="none" stroke="#e9e4d4" strokeOpacity={1} strokeWidth={1} />
      <path d="M3 12h17" fill="none" stroke={BARK} strokeOpacity={1} strokeWidth={1.5} />
      <path d="m19 9.5 3.5 2.5-3.5 2.5Z" fill={STEEL} />
      <path d="M2 10.5 4.5 12 2 13.5Z" fill={LEAF} />
    </g>
  );
}

// A staff topped with a glowing orb, sparks around it.
function EnchantingGlyph(): JSX.Element {
  return (
    <g>
      <path
        d="M5 22 15 8"
        stroke={WOOD}
        strokeOpacity={1}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
      <circle cx={17} cy={6} r={3.5} fill={ARCANE} />
      <path
        d="M8 4.5h3M9.5 3v3M20 13h3M21.5 11.5v3"
        stroke={ARCANE}
        strokeOpacity={1}
        strokeWidth={1.25}
      />
    </g>
  );
}

// A cut gem above a ring band.
function JewelcraftingGlyph(): JSX.Element {
  return (
    <g>
      <circle
        cx={12}
        cy={15.5}
        r={5.5}
        fill="none"
        stroke="#e8b830"
        strokeOpacity={1}
        strokeWidth={2.25}
      />
      <path d="M7 6 9.5 3h5L17 6l-5 5.5Z" fill="#3fb6c9" />
      <path d="M7 6h10" stroke="#fff" strokeOpacity={0.5} strokeWidth={1} />
    </g>
  );
}

const BLOOD = "#c8323c";

function MeleeGlyph(): JSX.Element {
  return (
    <g>
      <path d="M19.5 2.5 22 2l-.5 2.5L10 16l-2-2Z" fill={STEEL} />
      <path d="m5 13 6 6-1.5 1.5-6-6Z" fill={IRON} />
      <path
        d="m6.5 17.5-4 4"
        stroke={WOOD}
        strokeOpacity={1}
        strokeWidth={2.5}
        strokeLinecap="round"
      />
    </g>
  );
}

// A target with an arrow in its bullseye.
function RangedGlyph(): JSX.Element {
  return (
    <g>
      <circle cx="10" cy="14" r="8" fill="#f2ead8" />
      <circle cx="10" cy="14" r="5.5" fill={BLOOD} />
      <circle cx="10" cy="14" r="3" fill="#f2ead8" />
      <circle cx="10" cy="14" r="1.25" fill={BLOOD} />
      <path
        d="M10 14 20 4"
        stroke={BARK}
        strokeOpacity={1}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <path d="m19 2.5 3 .5-1 2 1.5 2-2.5-.5-.5 1-1.5-2Z" fill={LEAF} />
    </g>
  );
}

// A spell burst: a four-pointed star with a smaller spark beside it.
function MagicGlyph(): JSX.Element {
  return (
    <g>
      <path d="M10 3.5 12 11l7.5 2-7.5 2-2 7.5L8 15l-7.5-2L8 11Z" fill={ARCANE} />
      <path d="M10 9 10.8 12.2 14 13 10.8 13.8 10 17 9.2 13.8 6 13 9.2 12.2Z" fill="#f4ecff" />
      <path d="m19 1.5.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9Z" fill={ARCANE} />
    </g>
  );
}

function DefenceGlyph(): JSX.Element {
  return (
    <g>
      <path d="M12 2 20.5 5v6.5q0 6.5-8.5 10.5-8.5-4-8.5-10.5V5Z" fill={IRON} />
      <path d="M12 5.5 17.5 7.5v4q0 4-5.5 7Z" fill={STEEL} />
    </g>
  );
}

function StaminaGlyph(): JSX.Element {
  return (
    <path
      d="M12 21.5 3.5 13Q1 10 2.5 6.5 4.5 3 8 3.5q2.5.5 4 3 1.5-2.5 4-3 3.5-.5 5.5 3 1.5 3.5-1 6.5Z"
      fill={BLOOD}
    />
  );
}

const SKILL_GLYPHS: Readonly<Record<SkillId, () => JSX.Element>> = {
  mining: MiningGlyph,
  smithing: SmithingGlyph,
  fishing: FishingGlyph,
  cooking: CookingGlyph,
  woodcutting: WoodcuttingGlyph,
  fletching: FletchingGlyph,
  enchanting: EnchantingGlyph,
  jewelcrafting: JewelcraftingGlyph,
  melee: MeleeGlyph,
  ranged: RangedGlyph,
  magic: MagicGlyph,
  defence: DefenceGlyph,
  stamina: StaminaGlyph,
};

type SkillIconProps = {
  skill: SkillId;
  className?: string | undefined;
};

// Decorative: the Skill's name is always rendered beside it.
export function SkillIcon({ skill, className }: SkillIconProps): JSX.Element {
  const Glyph = SKILL_GLYPHS[skill];

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      className={className ?? "size-5 shrink-0"}
      stroke="currentColor"
      strokeOpacity={0.55}
      strokeWidth={0.75}
      strokeLinejoin="round"
    >
      <Glyph />
    </svg>
  );
}
