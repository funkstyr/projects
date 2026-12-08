import { Link } from "@tanstack/react-router";

import { Button } from "@projects/core-ui/button";
import { buttonVariants } from "@projects/core-ui/button-variants";
import { lazyModule, useLazyPopup } from "@projects/core-ui/lazy-popup";
import { Skeleton } from "@projects/core-ui/skeleton";
import { authClient } from "@/lib/auth-client";

import { UserMenuLabel } from "./user-menu-label";

const userMenuPopup = lazyModule(() => import("./user-menu-popup"));

// The header's account control: Sign In, or the signed-in user's menu. Loaded by user-menu.tsx
// right after the first paint, so the sign-in client (better-auth) stays out of the entry chunk.
export function UserMenuSession() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return <Skeleton className="h-9 w-24" />;
  }

  if (!session) {
    return (
      <Link to="/login" className={buttonVariants({ variant: "outline" })}>
        Sign In
      </Link>
    );
  }

  return <AccountMenu name={session.user.name} email={session.user.email} />;
}

// The menu (user-menu-popup.tsx) loads once the browser is idle, or on hover, focus or a press;
// until then a plain button stands in, so the menu's code stays out of the entry chunk.
function AccountMenu({ name, email }: { name: string; email: string }) {
  const { popup, triggerProps, popupProps } = useLazyPopup(userMenuPopup);

  if (popup !== undefined) {
    return <popup.UserMenuPopup name={name} email={email} {...popupProps} />;
  }

  return (
    <Button
      variant="outline"
      aria-label={`Account menu for ${name}`}
      aria-haspopup="menu"
      {...triggerProps}
    >
      <UserMenuLabel name={name} />
    </Button>
  );
}
