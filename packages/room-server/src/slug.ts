import { customAlphabet } from "nanoid";

import type { RoomSlug } from "@projects/room-protocol/ids";

import { checkedSlug } from "./checked-ids";

const alphabet = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const generate = customAlphabet(alphabet, 10);

export function generateSlug(): RoomSlug {
  return checkedSlug(generate());
}

export type SlugInsertResult = { collided: boolean };

export type SlugInsert = (slug: RoomSlug) => Promise<SlugInsertResult>;

export async function generateSlugWithRetry(insert: SlugInsert): Promise<RoomSlug> {
  const first = generateSlug();
  const r1 = await insert(first);

  if (!r1.collided) {
    return first;
  }

  const second = generateSlug();
  const r2 = await insert(second);

  if (!r2.collided) {
    return second;
  }

  throw new Error("slug_collision_after_retry");
}
