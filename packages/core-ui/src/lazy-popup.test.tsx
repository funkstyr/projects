import { useLayoutEffect, useState } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { stubIdleCallbacks } from "./_idle-callbacks";
import { lazyModule, useLazyPopup } from "./lazy-popup";
import type { LazyModule, LazyPopupProps } from "./lazy-popup";

test("loads once however often it's asked, and remembers what it loaded", async () => {
  const importer = vi.fn<() => Promise<{ name: string }>>(() => Promise.resolve({ name: "menu" }));

  const module = lazyModule(importer);

  expect(module.loaded()).toBeUndefined();

  const [first, second] = await Promise.all([module.load(), module.load()]);

  expect(first).toBe(second);
  expect(module.loaded()).toBe(first);
  expect(importer).toHaveBeenCalledOnce();
});

// A chunk the network dropped shouldn't leave the menu dead for the rest of the visit.
test("tries again after a failed load", async () => {
  const importer = vi
    .fn<() => Promise<{ name: string }>>()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ name: "menu" });

  const module = lazyModule(importer);

  await expect(module.load()).rejects.toThrow("offline");
  await expect(module.load()).resolves.toEqual({ name: "menu" });
  expect(importer).toHaveBeenCalledTimes(2);
});

// A popup that records the props each of its mounts started from.
function recordingPopup() {
  const mounts: Array<LazyPopupProps> = [];

  function Popup(props: LazyPopupProps) {
    const [first] = useState(props);

    // A layout effect, so it has run by the time the button can be found.
    useLayoutEffect(() => {
      mounts.push(first);
    }, [first]);

    return <button type="button">Loaded</button>;
  }

  return { mounts, Popup };
}

// `generation` remounts the loaded popup, as a phone turning wide swaps the sheet for a menu.
function Harness({
  module,
  generation = 0,
}: {
  module: LazyModule<(props: LazyPopupProps) => React.ReactElement>;
  generation?: number;
}) {
  const { popup: Popup, triggerProps, popupProps } = useLazyPopup(module);

  return Popup === undefined ? (
    <button type="button" {...triggerProps}>
      Stand-in
    </button>
  ) : (
    <Popup key={generation} {...popupProps} />
  );
}

const CLOSED = { openOnMount: undefined, focusTrigger: false };

// The browser never goes idle here, so only the stand-in loads the popup.
beforeEach(() => {
  stubIdleCallbacks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// `offlineFirst`: the first load fails, as a chunk the network dropped.
function setup({ offlineFirst = false } = {}) {
  const { mounts, Popup } = recordingPopup();
  const importer = vi.fn<() => Promise<typeof Popup>>().mockResolvedValue(Popup);

  if (offlineFirst) {
    importer.mockRejectedValueOnce(new Error("offline"));
  }

  const module = lazyModule(importer);
  const view = render(<Harness module={module} />);

  return {
    mounts,
    standIn: () => screen.getByRole("button", { name: "Stand-in" }),
    remount: () => view.rerender(<Harness module={module} generation={1} />),
  };
}

const loaded = () => screen.findByRole("button", { name: "Loaded" });

test("a key press before the popup loaded opens it as a key press would", async () => {
  const { mounts, standIn } = setup();

  // Enter or Space on a button clicks it with no pointer: `detail` 0.
  fireEvent.click(standIn(), { detail: 0 });
  await loaded();

  expect(mounts).toEqual([{ openOnMount: "keyboard", focusTrigger: false }]);
});

test("a mouse press opens it as a pointer would, before its click lands", async () => {
  const { mounts, standIn } = setup();

  fireEvent.pointerDown(standIn(), { pointerType: "mouse", button: 0 });
  await loaded();

  expect(mounts).toEqual([{ openOnMount: "pointer", focusTrigger: false }]);
});

test("a right or middle press loads it but doesn't open it", async () => {
  const { mounts, standIn } = setup();

  fireEvent.pointerDown(standIn(), { pointerType: "mouse", button: 2 });
  await loaded();

  expect(mounts).toEqual([CLOSED]);
});

test("the stand-in's focus passes to the loaded trigger", async () => {
  const { mounts, standIn } = setup();

  act(() => {
    standIn().focus();
  });
  await loaded();

  expect(mounts).toEqual([{ openOnMount: undefined, focusTrigger: true }]);
});

// A phone turning wide remounts the popup (the sheet becomes a menu): it mustn't open again by
// itself, or take the focus.
test("only the popup's first mount opens it or takes the focus", async () => {
  const { mounts, standIn, remount } = setup();

  act(() => {
    standIn().focus();
  });
  fireEvent.click(standIn(), { detail: 0 });
  await loaded();
  remount();

  expect(mounts).toEqual([{ openOnMount: "keyboard", focusTrigger: true }, CLOSED]);
});

test("a press whose load failed doesn't open the popup when a later hover loads it", async () => {
  const { mounts, standIn } = setup({ offlineFirst: true });

  fireEvent.click(standIn(), { detail: 0 });
  await waitFor(() => {
    expect(console.error).toHaveBeenCalledOnce();
  });
  fireEvent.pointerEnter(standIn());
  await loaded();

  expect(mounts).toEqual([CLOSED]);
});

test("a press after a failed load tries again, and opens the popup", async () => {
  const { mounts, standIn } = setup({ offlineFirst: true });

  fireEvent.click(standIn(), { detail: 0 });
  await waitFor(() => {
    expect(console.error).toHaveBeenCalledOnce();
  });
  fireEvent.click(standIn(), { detail: 1 });
  await loaded();

  expect(mounts).toEqual([{ openOnMount: "pointer", focusTrigger: false }]);
});
