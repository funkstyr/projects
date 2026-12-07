import { createContext, use } from "react";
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

type StLinkProps = { path: StPath; className?: string; children: ReactNode };

export function StLink({ path, className, children }: StLinkProps): ReactElement {
  const renderLink = use(LinkContext);

  return renderLink(
    className === undefined
      ? { href: href(path), children }
      : { href: href(path), className, children },
  );
}
