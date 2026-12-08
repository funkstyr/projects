import { MenuIcon } from "lucide-react";

import { Button } from "@projects/core-ui/button";
import { lazyModule, useLazyPopup } from "@projects/core-ui/lazy-popup";

import type { NavLink } from "./nav-header";

type NavMenuProps = {
  // Listed first and current only on itself.
  home?: NavLink;
  links: ReadonlyArray<NavLink>;
};

const navMenuPopup = lazyModule(() => import("./nav-menu-popup"));

// The sections on narrow screens, where they don't fit in a row. The menu (nav-menu-popup.tsx)
// loads once the browser is idle, or on hover, focus or a press; until then a plain button
// stands in, so the menu's code stays out of the entry chunk.
export function NavMenu({ home, links }: NavMenuProps): React.ReactElement {
  const { popup, triggerProps, popupProps } = useLazyPopup(navMenuPopup);

  if (popup !== undefined) {
    return <popup.NavMenuPopup home={home} links={links} {...popupProps} />;
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Sections"
      aria-haspopup="menu"
      {...triggerProps}
    >
      <MenuIcon aria-hidden="true" />
    </Button>
  );
}
