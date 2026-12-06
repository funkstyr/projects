import type { JSX } from "react";

import type { Action } from "../content/action";
import type { ItemId } from "../content/items";
import {
  EssenceGlyph,
  HoodGlyph,
  LeggingsGlyph,
  RobeGlyph,
  RunesGlyph,
  StaffGlyph,
} from "./enchanted-glyphs";
import { ArrowsGlyph, BodyGlyph, BowGlyph, ChapsGlyph, CowlGlyph } from "./fletched-glyphs";
import {
  AnglerfishGlyph,
  BarGlyph,
  FishGlyph,
  LobsterGlyph,
  LogGlyph,
  OreGlyph,
  SharkGlyph,
  ShrimpGlyph,
  SteamGlyph,
  SwordfishGlyph,
} from "./item-glyphs";
import type { GlyphProps } from "./item-glyphs";
import { ITEM_ICONS } from "./item-icon-specs";
import type { Glyph } from "./item-icon-specs";
import { AmuletGlyph, CharmGlyph, CutGemGlyph, GemGlyph, RingGlyph } from "./jewel-glyphs";
import { BonesGlyph, HideGlyph } from "./material-glyphs";
import {
  AxeGlyph,
  BootsGlyph,
  ChestplateGlyph,
  DaggerGlyph,
  HarpoonGlyph,
  HelmetGlyph,
  LegsGlyph,
  PickaxeGlyph,
  ShieldGlyph,
  ShouldersGlyph,
  SwordGlyph,
  WristsGlyph,
} from "./piece-glyphs";
import { SkillIcon } from "./skill-icon";

const GLYPHS: Readonly<Record<Glyph, (props: GlyphProps) => JSX.Element>> = {
  ore: OreGlyph,
  bar: BarGlyph,
  pickaxe: PickaxeGlyph,
  harpoon: HarpoonGlyph,
  sword: SwordGlyph,
  axe: AxeGlyph,
  helmet: HelmetGlyph,
  shield: ShieldGlyph,
  legs: LegsGlyph,
  chestplate: ChestplateGlyph,
  dagger: DaggerGlyph,
  shoulders: ShouldersGlyph,
  wrists: WristsGlyph,
  boots: BootsGlyph,
  fish: FishGlyph,
  shrimp: ShrimpGlyph,
  lobster: LobsterGlyph,
  swordfish: SwordfishGlyph,
  shark: SharkGlyph,
  anglerfish: AnglerfishGlyph,
  log: LogGlyph,
  bones: BonesGlyph,
  hide: HideGlyph,
  arrows: ArrowsGlyph,
  bow: BowGlyph,
  cowl: CowlGlyph,
  chaps: ChapsGlyph,
  body: BodyGlyph,
  essence: EssenceGlyph,
  runes: RunesGlyph,
  staff: StaffGlyph,
  hood: HoodGlyph,
  leggings: LeggingsGlyph,
  robe: RobeGlyph,
  gem: GemGlyph,
  "cut-gem": CutGemGlyph,
  ring: RingGlyph,
  amulet: AmuletGlyph,
  charm: CharmGlyph,
};

type ItemIconProps = {
  item: ItemId;
  className?: string | undefined;
};

// Decorative: the Item's name is always rendered beside it.
export function ItemIcon({ item, className }: ItemIconProps): JSX.Element {
  const { glyph, color, cooked } = ITEM_ICONS[item];
  const Glyph = GLYPHS[glyph];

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
      <Glyph color={color} />

      {cooked ? <SteamGlyph /> : null}
    </svg>
  );
}

type ActionIconProps = {
  action: Action;
  className?: string | undefined;
};

// An Action is drawn as the Item it makes.
export function ActionIcon({ action, className }: ActionIconProps): JSX.Element {
  const product = action.outputs[0]?.item;

  if (product === undefined) {
    return <SkillIcon skill={action.skill} className={className} />;
  }

  return <ItemIcon item={product} className={className} />;
}
