import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "./collapsible";

afterEach(cleanup);

test("the trigger shows and hides the panel, reporting its state", () => {
  render(
    <Collapsible>
      <CollapsibleTrigger className="ps-4">Scoring</CollapsibleTrigger>

      <CollapsiblePanel>Kings score three.</CollapsiblePanel>
    </Collapsible>,
  );

  const trigger = screen.getByRole("button", { name: "Scoring" });

  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(trigger.className).toContain("ps-4");

  fireEvent.click(trigger);

  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByText("Kings score three.")).toBeTruthy();

  fireEvent.click(trigger);

  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});
