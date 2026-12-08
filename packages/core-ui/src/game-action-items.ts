import { createContext } from "react";
import type { ComponentType, ReactNode } from "react";

export type GameActionProps = { onSelect?: () => void; children: ReactNode };

export type GameToggleProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  // Its name: fixed text, the same whether it's on or off.
  children: ReactNode;
};

// How the open Game actions draw an action and a setting: menu items under ⋯, or buttons and
// switches in the phone's sheet. Provided by the loaded menu or sheet (game-actions.tsx), so
// game-header.tsx's GameAction and GameToggle bring none of that code into the entry chunk.
export type GameActionItems = {
  Action: ComponentType<GameActionProps>;
  Toggle: ComponentType<GameToggleProps>;
};

export const GameActionItemsContext = createContext<GameActionItems | null>(null);
