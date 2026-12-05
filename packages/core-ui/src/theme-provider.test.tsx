import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { ThemeProvider } from "./theme-provider";

// next-themes listens for the OS scheme; jsdom has no matchMedia.
beforeEach(() => {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: false,
      media: query,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })),
  );
  document.head.innerHTML = `
    <meta name="theme-color" content="#f1f5f9" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#1c1917" media="(prefers-color-scheme: dark)" />
    <style>:root { --background: oklch(0.97 0 0); } .dark { --background: oklch(0.22 0 0); }</style>
  `;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.head.innerHTML = "";
  document.documentElement.className = "";
});

const themeColors = () =>
  Array.from(document.head.querySelectorAll('meta[name="theme-color"]'), (meta) =>
    meta.getAttribute("content"),
  );

test("renders its children and puts the browser chrome on the saved theme's background", async () => {
  localStorage.setItem("theme", "dark");

  render(
    <ThemeProvider>
      <p>Table</p>
    </ThemeProvider>,
  );

  expect(screen.getByText("Table")).toBeTruthy();
  await vi.waitFor(() => {
    expect(themeColors()).toEqual(["oklch(0.22 0 0)"]);
  });
});
