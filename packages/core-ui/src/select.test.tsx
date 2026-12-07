import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "./select";

afterEach(cleanup);

function renderSeatSelect(onValueChange = vi.fn<(value: string | null) => void>()) {
  render(
    <Select placeholder="Pick a Seat" onValueChange={onValueChange}>
      <SelectLabel>Seat</SelectLabel>

      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>

      <SelectContent>
        <SelectItem value="north">North</SelectItem>
        <SelectItem value="south">South</SelectItem>
      </SelectContent>
    </Select>,
  );

  return onValueChange;
}

test("the trigger is named by its label, shows the placeholder, and a chosen item replaces it", () => {
  const onValueChange = renderSeatSelect();

  const trigger = screen.getByRole("combobox", { name: "Seat" });

  expect(trigger.textContent).toContain("Pick a Seat");

  fireEvent.click(trigger);
  fireEvent.click(screen.getByRole("option", { name: "South" }));

  expect(onValueChange).toHaveBeenLastCalledWith("south", expect.anything());
  expect(trigger.textContent).toContain("South");
});
