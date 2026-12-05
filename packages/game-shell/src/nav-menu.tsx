import { useMemo } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRightIcon, CheckIcon, MenuIcon } from "lucide-react";

import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@projects/core-ui/menu";

import type { ExternalNavLink, NavLink } from "./nav-header";

type NavMenuProps = {
  // Listed first and current only on itself, when the bar has no home link of its own.
  home?: NavLink;
  links: ReadonlyArray<NavLink>;
  // Off-app links, after a separator.
  external?: ReadonlyArray<ExternalNavLink> | undefined;
};

const NO_EXTERNAL: ReadonlyArray<ExternalNavLink> = [];

const selectPathname = (state: { location: { pathname: string } }): string =>
  state.location.pathname;

function isCurrent(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

// Home is current only on itself: every path is under it.
function isHome(pathname: string, to: string): boolean {
  return pathname === to || `${pathname}/` === to;
}

// The sections on narrow screens, where they don't fit in a row: a menu
// button that opens a sheet of links, the current one checked.
export function NavMenu({ home, links, external = NO_EXTERNAL }: NavMenuProps): React.ReactElement {
  const pathname = useRouterState({ select: selectPathname });

  return (
    <Menu presentation="auto">
      <MenuTrigger variant="ghost" size="icon" aria-label="Sections">
        <MenuIcon aria-hidden="true" />
      </MenuTrigger>

      <MenuContent align="start" className="min-w-48">
        {home ? (
          <NavMenuItem to={home.to} label={home.label} current={isHome(pathname, home.to)} />
        ) : null}

        {links.map(({ to, label }) => (
          <NavMenuItem key={to} to={to} label={label} current={isCurrent(pathname, to)} />
        ))}

        {external.length > 0 && <MenuSeparator />}

        {external.map(({ href, label }) => (
          <ExternalMenuItem key={href} href={href} label={label} />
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

function ExternalMenuItem({ href, label }: ExternalNavLink): React.ReactElement {
  // MenuItem fills the anchor with the label; aria-label names it for lint, which can't see that.
  const link = useMemo(() => <a href={href} aria-label={label} />, [href, label]);

  return (
    <MenuItem render={link} className="justify-between text-sm">
      {label}

      <ArrowUpRightIcon aria-hidden="true" className="text-muted-foreground" />
    </MenuItem>
  );
}
