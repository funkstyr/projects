import type { ReactElement, ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { href, useHqSystem } from "@projects/spacetraders/spacetraders-app";

const OVERVIEW = href({ to: "overview" });
const FLEET = href({ to: "fleet" });
const CONTRACTS = href({ to: "contracts" });
const AGENTS = href({ to: "agents" });
const ACCOUNT = href({ to: "account" });

const EXACT = { exact: true } as const;

// The router marks the current section `data-status="active"` (and aria-current).
const LINK_CLASS =
  "text-muted-foreground hover:text-foreground data-[status=active]:text-foreground data-[status=active]:font-medium whitespace-nowrap py-2 pointer-coarse:min-h-11 inline-flex items-center";

function SubNavLink({
  to,
  exact = false,
  children,
}: {
  to: string;
  exact?: boolean;
  children: ReactNode;
}): ReactElement {
  return (
    <Link to={to} className={LINK_CLASS} {...(exact ? { activeOptions: EXACT } : {})}>
      {children}
    </Link>
  );
}

// SpaceTraders' sections. System opens the agent's HQ system, so it waits for /my/agent.
export function SpaceTradersSubNav(): ReactElement {
  const hqSystem = useHqSystem();

  return (
    <nav aria-label="SpaceTraders" className="border-b">
      <div className="mx-auto flex w-full max-w-7xl gap-4 overflow-x-auto px-4 text-sm">
        <SubNavLink to={OVERVIEW} exact>
          Overview
        </SubNavLink>

        <SubNavLink to={FLEET}>Fleet</SubNavLink>

        <SubNavLink to={CONTRACTS}>Contracts</SubNavLink>

        {hqSystem === undefined ? null : (
          <SubNavLink to={href({ to: "system", systemSymbol: hqSystem })}>System</SubNavLink>
        )}

        <SubNavLink to={AGENTS}>Agents</SubNavLink>

        <SubNavLink to={ACCOUNT}>Account</SubNavLink>
      </div>
    </nav>
  );
}
