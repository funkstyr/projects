import { useCallback, useEffect, useMemo, useState } from "react";
import type { FocusEvent, MouseEvent, PointerEvent } from "react";

import { whenIdle } from "./when-idle";

// Code that loads once, on the first `load()`; a failed load can be tried again.
export type LazyModule<T> = { load: () => Promise<T>; loaded: () => T | undefined };

export function lazyModule<T>(importer: () => Promise<T>): LazyModule<T> {
  let pending: Promise<T> | undefined;
  let value: T | undefined;

  const load = (): Promise<T> => {
    if (pending === undefined) {
      pending = importer().then((loaded) => {
        value = loaded;

        return loaded;
      });

      // Forget a failed load (a chunk the network dropped), so the next press tries again.
      pending.catch(() => {
        pending = undefined;
      });
    }

    return pending;
  };

  return { load, loaded: () => value };
}

// How the stand-in was pressed before its popup loaded: by keyboard (Enter or Space, which
// focus a menu's first item) or by pointer.
export type PopupOpener = "keyboard" | "pointer";

// What a loaded popup takes from its stand-in, on its first mount only: open at once (pressed
// before it loaded), and take the focus the stand-in had.
export type LazyPopupProps = { openOnMount: PopupOpener | undefined; focusTrigger: boolean };

// For the stand-in trigger, a plain button until the popup loads. It names its popup itself
// (`aria-haspopup`), as the loaded trigger will.
type StandInTriggerProps = {
  "aria-expanded": false;
  onClick: (event: MouseEvent) => void;
  onFocus: (event: FocusEvent) => void;
  onBlur: () => void;
  onPointerDown: (event: PointerEvent) => void;
  onPointerEnter: () => void;
};

type LazyPopup<T> = {
  // The loaded module, once it has loaded; until then render the stand-in.
  popup: T | undefined;
  triggerProps: StandInTriggerProps;
  popupProps: LazyPopupProps;
};

function reportLoadError(error: Error): void {
  console.error("A popup's code didn't load", error);
}

// A menu, sheet or dialog whose code stays out of the entry chunk: a light stand-in trigger
// renders first, and the popup's module loads once the browser is idle, or sooner on intent
// (hover, focus, press). A press before it has loaded opens it as soon as it has.
export function useLazyPopup<T>(module: LazyModule<T>): LazyPopup<T> {
  const [popup, setPopup] = useState(module.loaded);

  const [openOnLoad, setOpenOnLoad] = useState<PopupOpener>();

  const [focused, setFocused] = useState(false);

  // A press whose load failed is forgotten, so a later hover or idle load doesn't open it.
  const load = useCallback(() => {
    const forgetPress = (error: Error) => {
      setOpenOnLoad(undefined);
      reportLoadError(error);
    };

    module.load().then((loaded) => setPopup(() => loaded), forgetPress);
  }, [module]);

  useEffect(() => (popup === undefined ? whenIdle(load) : undefined), [popup, load]);

  // The popup read both on its mount (its effects run before this one); a later mount, such as
  // a phone turning wide, starts closed and leaves the focus alone. React fires no blur for the
  // stand-in it removed, so `focused` is cleared here too.
  useEffect(() => {
    if (popup !== undefined) {
      // Can't be derived: only after the popup's first mount may the press be forgotten.
      // oxlint-disable-next-line react/set-state-in-effect -- one-shot props, cleared after their one read
      setOpenOnLoad(undefined);
      setFocused(false);
    }
  }, [popup]);

  const triggerProps = useMemo<StandInTriggerProps>(() => {
    const open = (opener: PopupOpener) => {
      setOpenOnLoad(opener);
      load();
    };

    return {
      "aria-expanded": false,
      // Enter and Space click a button with no pointer: `detail` 0.
      onClick: (event) => open(event.detail === 0 ? "keyboard" : "pointer"),
      onFocus: () => {
        setFocused(true);
        load();
      },
      onBlur: () => setFocused(false),
      // A mouse press can outlast the load, which swaps the button before its click lands.
      // Only the primary button opens; any press starts the load.
      onPointerDown: (event) =>
        event.pointerType === "mouse" && event.button === 0 ? open("pointer") : load(),
      onPointerEnter: load,
    };
  }, [load]);

  const popupProps = useMemo(
    () => ({ openOnMount: openOnLoad, focusTrigger: focused }),
    [openOnLoad, focused],
  );

  return { popup, triggerProps, popupProps };
}

// A ref for the loaded trigger: focuses it on mount when the stand-in had the focus.
export function useFocusOnMount(focus: boolean): (element: HTMLElement | null) => void {
  return useCallback(
    (element: HTMLElement | null) => {
      if (focus) {
        element?.focus();
      }
    },
    [focus],
  );
}
