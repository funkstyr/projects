import type { ItemStack } from "../content/action";
import type { ItemId } from "../content/items";

// What a Mob can drop per kill: each entry drops `count` of its Item with probability `chance`
// (0 to 1), independently of the others.
export type DropTable = ReadonlyArray<{ item: ItemId; chance: number; count: number }>;

export type DropRoll = { drops: ReadonlyArray<ItemStack>; counter: number };

// One kill's drops, from the Save's seed and roll counter (ADR 0014). Each entry's roll is a
// hash of (seed, counter, entry), so it never depends on earlier rolls: a batch split
// anywhere grants the same drops. The counter advances by one per roll.
export function rollDrops(seed: number, counter: number, table: DropTable): DropRoll {
  const drops = table.flatMap((entry, index) =>
    unitRoll(seed, counter, index) < entry.chance ? [{ item: entry.item, count: entry.count }] : [],
  );

  return { drops, counter: counter + 1 };
}

// A number in [0, 1) from three integers: each is folded in through murmur3's finalizer.
function unitRoll(seed: number, counter: number, index: number): number {
  const mixed = fmix32(fmix32(fmix32(seed + 0x9e_37_79_b9) ^ counter) ^ index);

  return mixed / 4_294_967_296;
}

function fmix32(value: number): number {
  let h = value >>> 0;

  h ^= h >>> 16;
  h = Math.imul(h, 0x85_eb_ca_6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2_b2_ae_35);
  h ^= h >>> 16;

  return h >>> 0;
}
