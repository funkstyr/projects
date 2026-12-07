import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { Input } from "./input";

afterEach(cleanup);

test("reports each edit through onValueChange and keeps extra classes", () => {
  const onValueChange = vi.fn<(value: string) => void>();

  render(<Input aria-label="Display name" className="w-40" onValueChange={onValueChange} />);

  const input = screen.getByRole("textbox", { name: "Display name" });

  fireEvent.input(input, { target: { value: "Ada" } });

  expect(onValueChange).toHaveBeenLastCalledWith("Ada", expect.anything());
  expect(input.className).toContain("w-40");
});
