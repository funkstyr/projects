import { useMemo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { CheckIcon, MenuIcon } from "lucide-react";

import { useFocusOnMount } from "@projects/core-ui/lazy-popup";
import type { LazyPopupProps } from "@projects/core-ui/lazy-popup";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@projects/core-ui/menu";

import { isCurrent, isHome, selectPathname } from "./nav-current";
import type { NavLink } from "./nav-header";

type NavMenuPopupProps = LazyPopupProps & {
  // Listed first and current only on itself.
  home: NavLink | undefined;
  links: ReadonlyArray<NavLink>;
};

// The sections menu itself, loaded on first use (nav-menu.tsx renders a stand-in until then): a
// menu button that opens a sheet of links on a phone, the current one checked.
export function NavMenuPopup({
  home,
  links,
  defaultOpen,
  focusTrigger,
}: NavMenuPopupProps): React.ReactElement {
  const pathname = useRouterState({ select: selectPathname });

  const triggerRef = useFocusOnMount(focusTrigger);

  return (
    <Menu presentation="auto" defaultOpen={defaultOpen}>
      <MenuTrigger ref={triggerRef} variant="ghost" size="icon" aria-label="Sections">
        <MenuIcon aria-hidden="true" />
      </MenuTrigger>

      <MenuContent align="start" className="min-w-48">
        {home ? (
          <NavMenuItem to={home.to} label={home.label} current={isHome(pathname, home.to)} />
        ) : null}

        {links.map(({ to, label }) => (
          <NavMenuItem key={to} to={to} label={label} current={isCurrent(pathname, to)} />
        ))}
      </MenuContent>
    </Menu>
  );
}

function NavMenuItem({ to, label, current }: NavLink & { current: boolean }): React.ReactElement {
  const link = useMemo(
    () => <Link to={to} aria-current={current ? "page" : undefined} />,
    [to, current],
  );

  return (
    <MenuItem render={link} className="justify-between text-sm aria-[current=page]:font-semibold">
      {label}

      {current && <CheckIcon aria-hidden="true" className="text-primary" />}
    </MenuItem>
  );
}
