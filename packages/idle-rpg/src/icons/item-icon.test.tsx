import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { ITEM_IDS } from "../content/items";
import type { ItemId } from "../content/items";
import { ItemIcon } from "./item-icon";

afterEach(() => {
  cleanup();
});

function drawing(item: ItemId): string {
  const { container } = render(<ItemIcon item={item} />);

  return container.querySelector("svg")?.innerHTML ?? "";
}

test("every Item draws a picture no other Item draws", () => {
  const drawings = ITEM_IDS.map(drawing);

  expect(drawings.filter((markup) => markup === "")).toEqual([]);
  expect(new Set(drawings).size).toBe(ITEM_IDS.length);
});
