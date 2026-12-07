import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { Toggle } from "./toggle";

afterEach(cleanup);

test("a press flips its pressed state while its name stays fixed", () => {
  const onPressedChange = vi.fn<(pressed: boolean) => void>();

  render(<Toggle aria-label="Mute sounds" onPressedChange={onPressedChange} />);

  const toggle = screen.getByRole("button", { name: "Mute sounds" });

  expect(toggle.getAttribute("aria-pressed")).toBe("false");

  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(onPressedChange).toHaveBeenLastCalledWith(true, expect.anything());
});
