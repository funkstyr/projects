import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// A fresh module graph loads slowly under coverage instrumentation.
const LOAD = { timeout: 4000 };

type MediaList = EventTarget & { matches: boolean; media: string };

// Work waiting for the browser to be idle; `idle()` runs it.
let idleWork: Array<() => void> = [];

function idle() {
  const work = idleWork;

  idleWork = [];

  for (const run of work) {
    run();
  }
}

// The Game actions' menu and sheet load on first use, or once the browser is idle: each test
// starts from a fresh module graph, so nothing has loaded them yet, and the browser is never
// idle unless the test says so.
beforeEach(() => {
  vi.resetModules();
  idleWork = [];
  vi.stubGlobal(
    "requestIdleCallback",
    vi.fn<(run: () => void) => number>((run) => idleWork.push(run)),
  );
  vi.stubGlobal("cancelIdleCallback", vi.fn<(handle: number) => void>());
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// A screen `width` px wide, answering max-width queries the way a browser would.
function viewport(width: number) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn<(media: string) => MediaList>((media) => {
      const max = /max-width:\s*([\d.]+)px/.exec(media)?.[1];

      return Object.assign(new EventTarget(), {
        matches: max !== undefined && width <= Number(max),
        media,
      });
    }),
  );
}

async function renderHeader() {
  const { GameAction, GameHeader } = await import("./game-header");

  const onRestart = vi.fn<() => void>();

  render(
    <GameHeader
      title="Royalty"
      actions={
        <>
          <GameAction>Rules</GameAction>

          <GameAction onSelect={onRestart}>Restart</GameAction>
        </>
      }
    />,
  );

  return { button: screen.getByRole("button", { name: "Game actions" }), onRestart };
}

test("before its menu has loaded, ⋯ already says it opens a closed menu", async () => {
  viewport(1024);

  const { button } = await renderHeader();

  expect(button.getAttribute("aria-haspopup")).toBe("menu");
  expect(button.getAttribute("aria-expanded")).toBe("false");
});

test("on a phone it says it opens a dialog, the sheet", async () => {
  viewport(375);

  const { button } = await renderHeader();

  expect(button.getAttribute("aria-haspopup")).toBe("dialog");
});

test("the first press opens the menu once it has loaded, and its actions work", async () => {
  viewport(1024);

  const { button, onRestart } = await renderHeader();

  fireEvent.click(button);

  const menu = await screen.findByRole("menu", {}, LOAD);

  fireEvent.click(within(menu).getByRole("menuitem", { name: "Restart" }));

  expect(onRestart).toHaveBeenCalledOnce();
});

test("the first tap opens the phone's sheet once it has loaded", async () => {
  viewport(375);

  const { button } = await renderHeader();

  fireEvent.click(button);

  const sheet = await screen.findByRole("dialog", { name: "Game actions" }, LOAD);

  expect(within(sheet).getByRole("button", { name: "Restart" })).toBeTruthy();
});

test("it loads once the browser is idle, before anyone presses it", async () => {
  viewport(1024);

  await renderHeader();

  expect(document.querySelector('[data-slot="menu-trigger"]')).toBeNull();

  act(idle);

  await vi.waitFor(() => {
    expect(document.querySelector('[data-slot="menu-trigger"]')).not.toBeNull();
  }, LOAD);
  expect(screen.queryByRole("menu")).toBeNull();
});

// Tabbing onto ⋯ starts loading its menu; the loaded button takes its place without dropping
// the keyboard's focus to the page.
test("a focused ⋯ keeps the focus when its menu arrives", async () => {
  viewport(1024);

  const { button } = await renderHeader();

  act(() => {
    button.focus();
  });

  await vi.waitFor(() => {
    expect(document.activeElement?.getAttribute("data-slot")).toBe("menu-trigger");
  }, LOAD);
  expect(document.activeElement?.getAttribute("aria-label")).toBe("Game actions");
  expect(screen.queryByRole("menu")).toBeNull();
});
