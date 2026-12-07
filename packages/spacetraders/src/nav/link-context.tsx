import { createContext, use, useCallback } from "react";
import type { Context, ReactElement, ReactNode } from "react";

import { href } from "./paths";
import type { StPath } from "./paths";

export type RenderLink = (props: {
  href: string;
  className?: string;
  children: ReactNode;
}) => ReactElement;

// The host app supplies its router's link; an anchor is the fallback.
const plainLink: RenderLink = ({ href: to, className, children }) => (
  <a href={to} className={className}>
    {children}
  </a>
);

export const LinkContext: Context<RenderLink> = createContext<RenderLink>(plainLink);

// Navigation without a link (a click on a chart mark): the host's router, else a page load.
export type Navigate = (to: string) => void;

const assignLocation: Navigate = (to) => {
  window.location.assign(to);
};

export const NavigateContext: Context<Navigate | undefined> = createContext<Navigate | undefined>(
  undefined,
);

export function useStNavigate(): (path: StPath) => void {
  const navigate = use(NavigateContext) ?? assignLocation;

  return useCallback((path: StPath) => navigate(href(path)), [navigate]);
}

type StLinkProps = { path: StPath; className?: string; children: ReactNode };

export function StLink({ path, className, children }: StLinkProps): ReactElement {
  const renderLink = use(LinkContext);

  return renderLink(
    className === undefined
      ? { href: href(path), children }
      : { href: href(path), className, children },
  );
}
