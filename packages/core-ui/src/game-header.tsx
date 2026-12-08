import { createContext, use } from "react";
import type { JSX, ReactNode } from "react";
import { EllipsisIcon } from "lucide-react";

import { Button } from "./button";
import { GameActionItemsContext } from "./game-action-items";
import type { GameActionProps, GameToggleProps } from "./game-action-items";
import { lazyModule, useLazyPopup } from "./lazy-popup";
import { useMediaQuery } from "./use-media-query";
import { cn } from "./utils";

// The site's own navigation, for a game header that stands in for the site header on a phone:
// `leading` before the title (the sections menu), `trailing` before the game's actions (the
// theme toggle). The app shell provides it; outside one the game header has neither.
export type SiteNav = { leading?: ReactNode; trailing?: ReactNode };

const SiteNavContext = createContext<SiteNav>({});

const SiteNavProvider = SiteNavContext;

type GameHeaderProps = {
  // The page's one heading.
  title: ReactNode;
  // Beside the title: the Game number, how the Room's connection is doing.
  status?: ReactNode;
  // `GameAction`s for the Game actions menu (⋯); none, no menu.
  actions?: ReactNode;
  // The game's content width (`max-w-6xl`), so the header lines up with the page under it.
  className?: string;
};

// A game page's header. At 640px and wider it's a title row over the game, the actions in a
// ⋯ menu at its end. Below 640px it's the page's only bar: the site header hides while a game
// header is on the page (game-shell), and this one sticks to the top carrying the site's
// sections menu and theme toggle, so the game starts right under one slim bar.
function GameHeader({ title, status, actions, className }: GameHeaderProps): JSX.Element {
  const { leading, trailing } = use(SiteNavContext);

  return (
    <header
      data-game-header
      className="bg-background/85 supports-backdrop-filter:bg-background/70 max-sm:sticky max-sm:top-0 max-sm:z-40 max-sm:border-b max-sm:backdrop-blur"
    >
      <div
        className={cn(
          "mx-auto flex w-full items-center gap-1 px-2.5 py-2 sm:gap-2 sm:px-4 sm:pt-8 sm:pb-0",
          className,
        )}
      >
        {leading ? <div className="flex shrink-0 items-center sm:hidden">{leading}</div> : null}

        <div className="flex min-w-0 flex-1 items-baseline gap-2">
          <h1 className="truncate text-base font-semibold sm:text-2xl">{title}</h1>

          {status ? (
            <div className="text-muted-foreground flex shrink-0 items-baseline gap-2 text-xs whitespace-nowrap">
              {status}
            </div>
          ) : null}
        </div>

        {trailing ? <div className="flex shrink-0 items-center sm:hidden">{trailing}</div> : null}

        {actions ? <GameActions>{actions}</GameActions> : null}
      </div>
    </header>
  );
}

// Below 640px (as Royalty's Rules) the actions are a modal bottom sheet; wider, a menu under ⋯.
const PHONE = "(max-width: 639.98px)";

const gameActionsPopup = lazyModule(() => import("./game-actions"));

// The ⋯ button. Its menu and sheet (game-actions.tsx) load once the browser is idle, or on
// hover, focus or a press; until then a plain button stands in, saying what it opens.
function GameActions({ children }: { children: ReactNode }): JSX.Element {
  const phone = useMediaQuery(PHONE);

  const { popup, triggerProps, popupProps } = useLazyPopup(gameActionsPopup);

  if (popup !== undefined) {
    return (
      <popup.GameActionsPopup phone={phone} {...popupProps}>
        {children}
      </popup.GameActionsPopup>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Game actions"
      aria-haspopup={phone ? "dialog" : "menu"}
      {...triggerProps}
    >
      <EllipsisIcon aria-hidden="true" />
    </Button>
  );
}

// One action in the Game actions: a menu item under ⋯, a full-width button in the phone's sheet,
// named the same either way. An action that opens a dialog renders that dialog outside the
// header (the menu and sheet unmount their content when they close) and opens it from `onSelect`.
function GameAction(props: GameActionProps): JSX.Element | null {
  const items = use(GameActionItemsContext);

  return items === null ? null : <items.Action {...props} />;
}

// A setting in the Game actions that takes effect at once (Vibrate): a switch in its label in
// the phone's sheet, a checkbox item under ⋯. Either way the menu or sheet stays open. Marked
// `data-game-setting`, apart from the actions.
function GameToggle(props: GameToggleProps): JSX.Element | null {
  const items = use(GameActionItemsContext);

  return items === null ? null : <items.Toggle {...props} />;
}

export { GameAction, GameHeader, GameToggle, SiteNavProvider };
