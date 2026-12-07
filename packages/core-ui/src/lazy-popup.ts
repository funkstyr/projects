import { useCallback, useEffect, useMemo, useState } from "react";
import type { FocusEvent, PointerEvent } from "react";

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

// What a loaded popup takes from its stand-in: open at once (pressed before it loaded), or take
// the focus the stand-in had.
export type LazyPopupProps = { defaultOpen: boolean; focusTrigger: boolean };

// For the stand-in trigger, a plain button until the popup loads. It names its popup itself
// (`aria-haspopup`), as the loaded trigger will.
type StandInTriggerProps = {
  "aria-expanded": false;
  onClick: () => void;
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

  const [openOnLoad, setOpenOnLoad] = useState(false);

  const [focused, setFocused] = useState(false);

  const load = useCallback(() => {
    module.load().then((loaded) => setPopup(() => loaded), reportLoadError);
  }, [module]);

  useEffect(() => (popup === undefined ? whenIdle(load) : undefined), [popup, load]);

  const open = useCallback(() => {
    setOpenOnLoad(true);
    load();
  }, [load]);

  const triggerProps = useMemo<StandInTriggerProps>(
    () => ({
      "aria-expanded": false,
      onClick: open,
      onFocus: () => {
        setFocused(true);
        load();
      },
      onBlur: () => setFocused(false),
      // A mouse press can outlast the load, which swaps the button before its click lands.
      onPointerDown: (event) => (event.pointerType === "mouse" ? open() : load()),
      onPointerEnter: load,
    }),
    [open, load],
  );

  const popupProps = useMemo(
    () => ({ defaultOpen: openOnLoad, focusTrigger: focused && !openOnLoad }),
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
