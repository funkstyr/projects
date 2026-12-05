import { afterEach, beforeEach, expect, test } from "vitest";

import { syncThemeColor } from "./theme-color";

let stop: () => void = () => undefined;

const metas = () => Array.from(document.head.querySelectorAll('meta[name="theme-color"]'));

const tags = () =>
  metas().map((meta) => [meta.getAttribute("content"), meta.getAttribute("media")]);

// Let the MutationObserver deliver the class change.
const flush = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

beforeEach(() => {
  document.head.innerHTML = `
    <meta name="theme-color" content="#f1f5f9" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#1c1917" media="(prefers-color-scheme: dark)" />
    <style>:root { --background: oklch(0.97 0 0); } .dark { --background: oklch(0.22 0 0); }</style>
  `;
  document.documentElement.className = "light";
});

afterEach(() => {
  stop();
  document.head.innerHTML = "";
  document.documentElement.className = "";
});

test("one theme-color, the active --background, whatever the OS prefers", () => {
  stop = syncThemeColor();

  expect(tags()).toEqual([["oklch(0.97 0 0)", null]]);
});

test("follows the app's theme when it changes", async () => {
  stop = syncThemeColor();

  document.documentElement.className = "dark";
  await flush();

  expect(tags()).toEqual([["oklch(0.22 0 0)", null]]);
});

test("adds the tag on a page that has none", () => {
  for (const meta of metas()) {
    meta.remove();
  }

  stop = syncThemeColor();

  expect(tags()).toEqual([["oklch(0.97 0 0)", null]]);
});
