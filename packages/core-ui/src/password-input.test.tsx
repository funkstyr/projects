import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { Field, FieldLabel } from "./field";
import { PasswordInput } from "./password-input";

afterEach(cleanup);

test("Show password reveals what's typed and hides it again", () => {
  render(
    <Field>
      <FieldLabel>Password</FieldLabel>

      <PasswordInput />
    </Field>,
  );

  const input = screen.getByLabelText("Password", { selector: "input" });
  const toggle = screen.getByRole("button", { name: "Show password" });

  expect(input.getAttribute("type")).toBe("password");

  fireEvent.click(toggle);

  expect(input.getAttribute("type")).toBe("text");

  fireEvent.click(toggle);

  expect(input.getAttribute("type")).toBe("password");
});
