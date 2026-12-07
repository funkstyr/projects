import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { Field, FieldDescription, FieldError, FieldLabel } from "./field";
import { Input } from "./input";

afterEach(cleanup);

test("a field names its control by its label and describes it by its description", () => {
  render(
    <Field className="mt-2">
      <FieldLabel>Display name</FieldLabel>

      <Input />

      <FieldDescription>Shown to other players.</FieldDescription>
    </Field>,
  );

  const input = screen.getByRole("textbox", { name: "Display name" });

  expect(input.getAttribute("aria-describedby")).toContain(
    screen.getByText("Shown to other players.").id,
  );
});

test("an invalid field shows its error and marks the control invalid", () => {
  render(
    <Field invalid>
      <FieldLabel>Room code</FieldLabel>

      <Input />

      <FieldError>No Room has that code.</FieldError>
    </Field>,
  );

  const input = screen.getByRole("textbox", { name: "Room code" });

  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(screen.getByText("No Room has that code.")).toBeTruthy();
});
