import { createContext, use, useCallback, useId, useRef, useState } from "react";
import type { JSX, ReactNode } from "react";
import { EllipsisIcon } from "lucide-react";

import { Button } from "./button";
import { GameActionItemsContext } from "./game-action-items";
import type { GameActionItems, GameActionProps, GameToggleProps } from "./game-action-items";
import { useFocusOnMount } from "./lazy-popup";
import type { LazyPopupProps } from "./lazy-popup";
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuTrigger,
  useMenuOpenOnMount,
} from "./menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./sheet";
import { Switch } from "./switch";

// In the sheet: run an action once the sheet has closed, so focus is back on ⋯ when the action
// opens a dialog, and goes back there when that dialog closes.
const SheetActionContext = createContext<((action: () => void) => void) | null>(null);

type GameActionsPopupProps = LazyPopupProps & { phone: boolean; children: ReactNode };

// The ⋯ button and what it opens, loaded on first use (game-header.tsx renders a stand-in until
// then): below 640px a modal bottom sheet, wider a menu. The sheet is core-ui's own
// (pointer-driven, so it settles under reduced motion), not ui-sdk's sheet presentation of a
// menu, whose touch driver doesn't.
export function GameActionsPopup({
  phone,
  openOnMount,
  focusTrigger,
  children,
}: GameActionsPopupProps): JSX.Element {
  const triggerRef = useFocusOnMount(focusTrigger);

  if (phone) {
    return (
      <GameActionsSheet defaultOpen={openOnMount !== undefined} triggerRef={triggerRef}>
        {children}
      </GameActionsSheet>
    );
  }

  return (
    <GameActionsMenu openOnMount={openOnMount} triggerRef={triggerRef}>
      {children}
    </GameActionsMenu>
  );
}

type GameActionsMenuProps = {
  openOnMount: LazyPopupProps["openOnMount"];
  triggerRef: (element: HTMLElement | null) => void;
  children: ReactNode;
};

function GameActionsMenu({ openOnMount, triggerRef, children }: GameActionsMenuProps): JSX.Element {
  const controller = useMenuOpenOnMount(openOnMount);

  return (
    <Menu controller={controller}>
      <MenuTrigger ref={triggerRef} variant="ghost" size="icon" aria-label="Game actions">
        <EllipsisIcon aria-hidden="true" />
      </MenuTrigger>

      <GameActionItemsContext value={MENU_ITEMS}>
        <MenuContent className="min-w-44">{children}</MenuContent>
      </GameActionItemsContext>
    </Menu>
  );
}

type GameActionsSheetProps = {
  defaultOpen: boolean;
  triggerRef: (element: HTMLElement | null) => void;
  children: ReactNode;
};

function GameActionsSheet({
  defaultOpen,
  triggerRef,
  children,
}: GameActionsSheetProps): JSX.Element {
  const [open, setOpen] = useState(defaultOpen);

  const pending = useRef<(() => void) | null>(null);

  const runAfterClose = useCallback((action: () => void) => {
    pending.current = action;
    setOpen(false);
  }, []);

  // Opening can finish after an action was chosen (a quick tap), so only a finished close runs it.
  const onOpenChangeComplete = useCallback((isOpen: boolean) => {
    const action = pending.current;

    if (isOpen || action === null) {
      return;
    }

    pending.current = null;
    action();
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen} onOpenChangeComplete={onOpenChangeComplete}>
      <SheetTrigger ref={triggerRef} variant="ghost" size="icon" aria-label="Game actions">
        <EllipsisIcon aria-hidden="true" />
      </SheetTrigger>

      <SheetContent>
        <SheetHeader>
          <SheetTitle>Game actions</SheetTitle>
        </SheetHeader>

        <SheetActionContext value={runAfterClose}>
          <GameActionItemsContext value={SHEET_ITEMS}>
            <div className="-mx-2 flex flex-col">{children}</div>
          </GameActionItemsContext>
        </SheetActionContext>
      </SheetContent>
    </Sheet>
  );
}

function SheetAction({ onSelect, children }: GameActionProps): JSX.Element {
  const runAfterClose = use(SheetActionContext);

  const select = useCallback(() => {
    runAfterClose?.(onSelect ?? noop);
  }, [runAfterClose, onSelect]);

  return (
    <Button data-game-action variant="ghost" className="justify-start text-sm" onClick={select}>
      {children}
    </Button>
  );
}

function MenuAction({ onSelect, children }: GameActionProps): JSX.Element {
  return (
    <MenuItem data-game-action className="text-sm" onSelect={onSelect ?? noop}>
      {children}
    </MenuItem>
  );
}

// In the sheet a switch in its label; neither it nor the menu's checkbox item closes them.
function SheetToggle({ checked, onCheckedChange, children }: GameToggleProps): JSX.Element {
  return (
    <label
      data-game-setting
      className="flex min-h-11 items-center justify-between gap-3 px-2.5 text-sm"
    >
      {children}

      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </label>
  );
}

function MenuToggle({ checked, onCheckedChange, children }: GameToggleProps): JSX.Element {
  const value = useId();

  return (
    <MenuCheckboxItem
      data-game-setting
      className="text-sm"
      value={value}
      checked={checked}
      onCheckedChange={onCheckedChange}
      closeOnSelect={false}
    >
      {children}
    </MenuCheckboxItem>
  );
}

const MENU_ITEMS: GameActionItems = { Action: MenuAction, Toggle: MenuToggle };

const SHEET_ITEMS: GameActionItems = { Action: SheetAction, Toggle: SheetToggle };

function noop(): void {}
