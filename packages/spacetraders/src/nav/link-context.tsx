import { use, useCallback } from "react";
import type { ReactElement, ReactNode } from "react";

import { LinkContext, NavigateContext } from "./link-contexts";
import { href } from "./paths";
import type { StPath } from "./paths";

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
