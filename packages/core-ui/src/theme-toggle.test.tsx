import { renderToString } from "react-dom/server";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { ThemeProvider } from "./theme-provider";
import { ThemeToggle } from "./theme-toggle";

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
});

test("a press switches to dark and back to light, saving the choice", () => {
  render(
    <ThemeProvider defaultTheme="light">
      <ThemeToggle />
    </ThemeProvider>,
  );

  const toggle = screen.getByRole("button", { name: "Dark mode" });

  expect(toggle.getAttribute("aria-pressed")).toBe("false");

  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(localStorage.getItem("theme")).toBe("dark");
  expect(document.documentElement.classList.contains("dark")).toBe(true);

  fireEvent.click(toggle);

  expect(toggle.getAttribute("aria-pressed")).toBe("false");
  expect(localStorage.getItem("theme")).toBe("light");
});

test("it renders unpressed on the server, whatever the saved theme", () => {
  localStorage.setItem("theme", "dark");

  const html = renderToString(
    <ThemeProvider>
      <ThemeToggle />
    </ThemeProvider>,
  );

  expect(html).toContain('aria-pressed="false"');
});
