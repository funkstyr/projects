import type { ItemId } from "../content/items";

export type Glyph =
  | "ore"
  | "bar"
  | "pickaxe"
  | "harpoon"
  | "sword"
  | "axe"
  | "helmet"
  | "shield"
  | "legs"
  | "chestplate"
  | "dagger"
  | "shoulders"
  | "wrists"
  | "boots"
  | "fish"
  | "shrimp"
  | "lobster"
  | "swordfish"
  | "shark"
  | "anglerfish"
  | "log"
  | "bones"
  | "hide"
  | "arrows"
  | "bow"
  | "cowl"
  | "chaps"
  | "body"
  | "essence"
  | "runes"
  | "staff"
  | "hood"
  | "leggings"
  | "robe"
  | "gem"
  | "cut-gem"
  | "ring"
  | "amulet"
  | "charm";

// How an Item is drawn: a Glyph tinted with its material or species colour,
// with steam over it once cooked.
export type ItemIconSpec = {
  glyph: Glyph;
  color: string;
  cooked: boolean;
};

const METAL = {
  copper: "#c8743a",
  tin: "#b9c2cb",
  silver: "#e6eaee",
  ironOre: "#a65632",
  gold: "#e8b830",
  coal: "#1e1e22",
  bronze: "#b5803f",
  iron: "#77818b",
  steel: "#9db0c2",
  mithril: "#4f86d9",
  adamant: "#2f9e6a",
  orichalcum: "#e0706a",
  starmetal: "#9a6cf0",
} as const;

const ore = (color: string): ItemIconSpec => ({ glyph: "ore", color, cooked: false });
const bar = (color: string): ItemIconSpec => ({ glyph: "bar", color, cooked: false });
const raw = (glyph: Glyph, color: string): ItemIconSpec => ({ glyph, color, cooked: false });
const cooked = (glyph: Glyph, color: string): ItemIconSpec => ({ glyph, color, cooked: true });

export const ITEM_ICONS: Readonly<Record<ItemId, ItemIconSpec>> = {
  "copper-ore": ore(METAL.copper),
  "tin-ore": ore(METAL.tin),
  "silver-ore": ore(METAL.silver),
  "iron-ore": ore(METAL.ironOre),
  "gold-ore": ore(METAL.gold),
  coal: ore(METAL.coal),
  "mithril-ore": ore(METAL.mithril),
  "adamantite-ore": ore(METAL.adamant),
  "orichalcum-ore": ore(METAL.orichalcum),
  "starmetal-ore": ore(METAL.starmetal),
  "bronze-bar": bar(METAL.bronze),
  "silver-bar": bar(METAL.silver),
  "iron-bar": bar(METAL.iron),
  "gold-bar": bar(METAL.gold),
  "steel-bar": bar(METAL.steel),
  "mithril-bar": bar(METAL.mithril),
  "adamant-bar": bar(METAL.adamant),
  "orichalcum-bar": bar(METAL.orichalcum),
  "starmetal-bar": bar(METAL.starmetal),
  "bronze-axe": raw("axe", METAL.bronze),
  "bronze-helmet": raw("helmet", METAL.bronze),
  "bronze-pickaxe": raw("pickaxe", METAL.bronze),
  "bronze-harpoon": raw("harpoon", METAL.bronze),
  "bronze-sword": raw("sword", METAL.bronze),
  "bronze-shield": raw("shield", METAL.bronze),
  "bronze-legs": raw("legs", METAL.bronze),
  "bronze-chestplate": raw("chestplate", METAL.bronze),
  "bronze-dagger": raw("dagger", METAL.bronze),
  "bronze-shoulders": raw("shoulders", METAL.bronze),
  "bronze-wrists": raw("wrists", METAL.bronze),
  "bronze-boots": raw("boots", METAL.bronze),
  "iron-axe": raw("axe", METAL.iron),
  "iron-helmet": raw("helmet", METAL.iron),
  "iron-pickaxe": raw("pickaxe", METAL.iron),
  "iron-harpoon": raw("harpoon", METAL.iron),
  "iron-sword": raw("sword", METAL.iron),
  "iron-shield": raw("shield", METAL.iron),
  "iron-legs": raw("legs", METAL.iron),
  "iron-chestplate": raw("chestplate", METAL.iron),
  "iron-dagger": raw("dagger", METAL.iron),
  "iron-shoulders": raw("shoulders", METAL.iron),
  "iron-wrists": raw("wrists", METAL.iron),
  "iron-boots": raw("boots", METAL.iron),
  "steel-axe": raw("axe", METAL.steel),
  "steel-helmet": raw("helmet", METAL.steel),
  "steel-pickaxe": raw("pickaxe", METAL.steel),
  "steel-harpoon": raw("harpoon", METAL.steel),
  "steel-sword": raw("sword", METAL.steel),
  "steel-shield": raw("shield", METAL.steel),
  "steel-legs": raw("legs", METAL.steel),
  "steel-chestplate": raw("chestplate", METAL.steel),
  "steel-dagger": raw("dagger", METAL.steel),
  "steel-shoulders": raw("shoulders", METAL.steel),
  "steel-wrists": raw("wrists", METAL.steel),
  "steel-boots": raw("boots", METAL.steel),
  "mithril-axe": raw("axe", METAL.mithril),
  "mithril-helmet": raw("helmet", METAL.mithril),
  "mithril-pickaxe": raw("pickaxe", METAL.mithril),
  "mithril-harpoon": raw("harpoon", METAL.mithril),
  "mithril-sword": raw("sword", METAL.mithril),
  "mithril-shield": raw("shield", METAL.mithril),
  "mithril-legs": raw("legs", METAL.mithril),
  "mithril-chestplate": raw("chestplate", METAL.mithril),
  "mithril-dagger": raw("dagger", METAL.mithril),
  "mithril-shoulders": raw("shoulders", METAL.mithril),
  "mithril-wrists": raw("wrists", METAL.mithril),
  "mithril-boots": raw("boots", METAL.mithril),
  "adamant-axe": raw("axe", METAL.adamant),
  "adamant-helmet": raw("helmet", METAL.adamant),
  "adamant-pickaxe": raw("pickaxe", METAL.adamant),
  "adamant-harpoon": raw("harpoon", METAL.adamant),
  "adamant-sword": raw("sword", METAL.adamant),
  "adamant-shield": raw("shield", METAL.adamant),
  "adamant-legs": raw("legs", METAL.adamant),
  "adamant-chestplate": raw("chestplate", METAL.adamant),
  "adamant-dagger": raw("dagger", METAL.adamant),
  "adamant-shoulders": raw("shoulders", METAL.adamant),
  "adamant-wrists": raw("wrists", METAL.adamant),
  "adamant-boots": raw("boots", METAL.adamant),
  "orichalcum-axe": raw("axe", METAL.orichalcum),
  "orichalcum-helmet": raw("helmet", METAL.orichalcum),
  "orichalcum-pickaxe": raw("pickaxe", METAL.orichalcum),
  "orichalcum-harpoon": raw("harpoon", METAL.orichalcum),
  "orichalcum-sword": raw("sword", METAL.orichalcum),
  "orichalcum-shield": raw("shield", METAL.orichalcum),
  "orichalcum-legs": raw("legs", METAL.orichalcum),
  "orichalcum-chestplate": raw("chestplate", METAL.orichalcum),
  "orichalcum-dagger": raw("dagger", METAL.orichalcum),
  "orichalcum-shoulders": raw("shoulders", METAL.orichalcum),
  "orichalcum-wrists": raw("wrists", METAL.orichalcum),
  "orichalcum-boots": raw("boots", METAL.orichalcum),
  "starmetal-axe": raw("axe", METAL.starmetal),
  "starmetal-helmet": raw("helmet", METAL.starmetal),
  "starmetal-pickaxe": raw("pickaxe", METAL.starmetal),
  "starmetal-harpoon": raw("harpoon", METAL.starmetal),
  "starmetal-sword": raw("sword", METAL.starmetal),
  "starmetal-shield": raw("shield", METAL.starmetal),
  "starmetal-legs": raw("legs", METAL.starmetal),
  "starmetal-chestplate": raw("chestplate", METAL.starmetal),
  "starmetal-dagger": raw("dagger", METAL.starmetal),
  "starmetal-shoulders": raw("shoulders", METAL.starmetal),
  "starmetal-wrists": raw("wrists", METAL.starmetal),
  "starmetal-boots": raw("boots", METAL.starmetal),
  "raw-shrimp": raw("shrimp", "#c9b3a3"),
  "cooked-shrimp": cooked("shrimp", "#f08a5d"),
  "raw-sardine": raw("fish", "#9fb8cc"),
  "cooked-sardine": cooked("fish", "#c99a5b"),
  "raw-trout": raw("fish", "#9cae7a"),
  "cooked-trout": cooked("fish", "#d4a066"),
  "raw-pike": raw("fish", "#5f7f45"),
  "cooked-pike": cooked("fish", "#b98a4e"),
  "raw-salmon": raw("fish", "#e8876a"),
  "cooked-salmon": cooked("fish", "#e6a77a"),
  "raw-tuna": raw("fish", "#3d5f8a"),
  "cooked-tuna": cooked("fish", "#a87a5a"),
  "raw-lobster": raw("lobster", "#35577a"),
  "cooked-lobster": cooked("lobster", "#d8432f"),
  "raw-swordfish": raw("swordfish", "#5a7fa6"),
  "cooked-swordfish": cooked("swordfish", "#c48f62"),
  "raw-shark": raw("shark", "#7d8a96"),
  "cooked-shark": cooked("shark", "#b58363"),
  "raw-anglerfish": raw("anglerfish", "#6b5a4a"),
  "cooked-anglerfish": cooked("anglerfish", "#a8744a"),
  "oak-log": raw("log", "#9a6a3c"),
  "birch-log": raw("log", "#e9e4d4"),
  "willow-log": raw("log", "#8c9a5b"),
  "maple-log": raw("log", "#c0562f"),
  "chestnut-log": raw("log", "#7a4a2a"),
  "yew-log": raw("log", "#5c3a2e"),
  "redwood-log": raw("log", "#a33b2b"),
  "ebony-log": raw("log", "#2b2420"),
  "ironbark-log": raw("log", "#6d727a"),
  "starwood-log": raw("log", "#7e9ce8"),
  bones: raw("bones", "#ece3cf"),
  hide: raw("hide", "#9a6a3e"),
  "bronze-arrows": raw("arrows", METAL.bronze),
  "oak-bow": raw("bow", "#9a6a3c"),
  "bronze-studded-cowl": raw("cowl", METAL.bronze),
  "bronze-studded-chaps": raw("chaps", METAL.bronze),
  "bronze-studded-body": raw("body", METAL.bronze),
  "iron-arrows": raw("arrows", METAL.iron),
  "maple-bow": raw("bow", "#c0562f"),
  "iron-studded-cowl": raw("cowl", METAL.iron),
  "iron-studded-chaps": raw("chaps", METAL.iron),
  "iron-studded-body": raw("body", METAL.iron),
  "steel-arrows": raw("arrows", METAL.steel),
  "yew-bow": raw("bow", "#5c3a2e"),
  "steel-studded-cowl": raw("cowl", METAL.steel),
  "steel-studded-chaps": raw("chaps", METAL.steel),
  "steel-studded-body": raw("body", METAL.steel),
  "mithril-arrows": raw("arrows", METAL.mithril),
  "redwood-bow": raw("bow", "#a33b2b"),
  "mithril-studded-cowl": raw("cowl", METAL.mithril),
  "mithril-studded-chaps": raw("chaps", METAL.mithril),
  "mithril-studded-body": raw("body", METAL.mithril),
  "adamant-arrows": raw("arrows", METAL.adamant),
  "ebony-bow": raw("bow", "#2b2420"),
  "adamant-studded-cowl": raw("cowl", METAL.adamant),
  "adamant-studded-chaps": raw("chaps", METAL.adamant),
  "adamant-studded-body": raw("body", METAL.adamant),
  "orichalcum-arrows": raw("arrows", METAL.orichalcum),
  "ironbark-bow": raw("bow", "#6d727a"),
  "orichalcum-studded-cowl": raw("cowl", METAL.orichalcum),
  "orichalcum-studded-chaps": raw("chaps", METAL.orichalcum),
  "orichalcum-studded-body": raw("body", METAL.orichalcum),
  "starmetal-arrows": raw("arrows", METAL.starmetal),
  "starwood-bow": raw("bow", "#7e9ce8"),
  "starmetal-studded-cowl": raw("cowl", METAL.starmetal),
  "starmetal-studded-chaps": raw("chaps", METAL.starmetal),
  "starmetal-studded-body": raw("body", METAL.starmetal),
  essence: raw("essence", "#b07cf0"),
  "bronze-runes": raw("runes", METAL.bronze),
  "oak-staff": raw("staff", "#9a6a3c"),
  "oak-hood": raw("hood", "#6a8f4e"),
  "oak-leggings": raw("leggings", "#6a8f4e"),
  "oak-robe": raw("robe", "#6a8f4e"),
  "iron-runes": raw("runes", METAL.iron),
  "maple-staff": raw("staff", "#c0562f"),
  "maple-hood": raw("hood", "#b0413e"),
  "maple-leggings": raw("leggings", "#b0413e"),
  "maple-robe": raw("robe", "#b0413e"),
  "steel-runes": raw("runes", METAL.steel),
  "yew-staff": raw("staff", "#5c3a2e"),
  "yew-hood": raw("hood", "#3e6b8a"),
  "yew-leggings": raw("leggings", "#3e6b8a"),
  "yew-robe": raw("robe", "#3e6b8a"),
  "mithril-runes": raw("runes", METAL.mithril),
  "redwood-staff": raw("staff", "#a33b2b"),
  "redwood-hood": raw("hood", "#7a3d8f"),
  "redwood-leggings": raw("leggings", "#7a3d8f"),
  "redwood-robe": raw("robe", "#7a3d8f"),
  "adamant-runes": raw("runes", METAL.adamant),
  "ebony-staff": raw("staff", "#2b2420"),
  "ebony-hood": raw("hood", "#2d3a5c"),
  "ebony-leggings": raw("leggings", "#2d3a5c"),
  "ebony-robe": raw("robe", "#2d3a5c"),
  "orichalcum-runes": raw("runes", METAL.orichalcum),
  "ironbark-staff": raw("staff", "#6d727a"),
  "ironbark-hood": raw("hood", "#c9a227"),
  "ironbark-leggings": raw("leggings", "#c9a227"),
  "ironbark-robe": raw("robe", "#c9a227"),
  "starmetal-runes": raw("runes", METAL.starmetal),
  "starwood-staff": raw("staff", "#7e9ce8"),
  "starwood-hood": raw("hood", "#d6d9f5"),
  "starwood-leggings": raw("leggings", "#d6d9f5"),
  "starwood-robe": raw("robe", "#d6d9f5"),
  gem: raw("gem", "#3fb6c9"),
  "cut-gem": raw("cut-gem", "#3fb6c9"),
  "silver-ring": raw("ring", "#d9dde2"),
  "silver-amulet": raw("amulet", "#d9dde2"),
  "silver-charm": raw("charm", "#d9dde2"),
  "sterling-ring": raw("ring", "#aeb9c4"),
  "sterling-amulet": raw("amulet", "#aeb9c4"),
  "sterling-charm": raw("charm", "#aeb9c4"),
  "gold-ring": raw("ring", "#e8b830"),
  "gold-amulet": raw("amulet", "#e8b830"),
  "gold-charm": raw("charm", "#e8b830"),
  "rose-gold-ring": raw("ring", "#e8a090"),
  "rose-gold-amulet": raw("amulet", "#e8a090"),
  "rose-gold-charm": raw("charm", "#e8a090"),
  "white-gold-ring": raw("ring", "#f1ecd8"),
  "white-gold-amulet": raw("amulet", "#f1ecd8"),
  "white-gold-charm": raw("charm", "#f1ecd8"),
  "red-gold-ring": raw("ring", "#d0603a"),
  "red-gold-amulet": raw("amulet", "#d0603a"),
  "red-gold-charm": raw("charm", "#d0603a"),
  "star-gold-ring": raw("ring", "#c9a8ff"),
  "star-gold-amulet": raw("amulet", "#c9a8ff"),
  "star-gold-charm": raw("charm", "#c9a8ff"),
};
