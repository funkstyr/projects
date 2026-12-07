import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { Listbox, ListboxItem } from "./listbox";

afterEach(cleanup);

test("a click selects an option and reports its value", () => {
  const onValueChange = vi.fn<(value: string | null) => void>();

  render(
    <Listbox aria-label="Deck" onValueChange={onValueChange}>
      <ListboxItem value="classic">Classic</ListboxItem>
      <ListboxItem value="jokers">With jokers</ListboxItem>
      <ListboxItem value="short" disabled>
        Short deck
      </ListboxItem>
    </Listbox>,
  );

  const jokers = screen.getByRole("option", { name: "With jokers" });

  fireEvent.click(jokers);

  expect(jokers.getAttribute("aria-selected")).toBe("true");
  expect(onValueChange).toHaveBeenLastCalledWith("jokers", expect.anything());
  expect(screen.getByRole("option", { name: "Short deck" }).getAttribute("aria-disabled")).toBe(
    "true",
  );
});
