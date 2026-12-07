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

// Navigation without a link (a click on a chart mark): the host router's navigate, which keeps
// the QueryClient and the router's basepath (a page load would drop both).
export type Navigate = (to: string) => void;

// Until a provider supplies one, navigation is a no-op rather than a page load.
const noNavigate: Navigate = () => undefined;

export const NavigateContext: Context<Navigate> = createContext<Navigate>(noNavigate);

export function useStNavigate(): (path: StPath) => void {
  const navigate = use(NavigateContext);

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
