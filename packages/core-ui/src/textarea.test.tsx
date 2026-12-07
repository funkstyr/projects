import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { Textarea } from "./textarea";

afterEach(cleanup);

test("reports each edit through onValueChange and keeps extra classes", () => {
  const onValueChange = vi.fn<(value: string) => void>();

  render(<Textarea aria-label="Message" className="h-24" onValueChange={onValueChange} />);

  const textarea = screen.getByRole("textbox", { name: "Message" });

  fireEvent.input(textarea, { target: { value: "Good game" } });

  expect(onValueChange).toHaveBeenLastCalledWith("Good game", expect.anything());
  expect(textarea.className).toContain("h-24");
});
