import { useCallback } from "react";
import { useNavigate } from "@tanstack/react-router";

import { useFocusOnMount } from "@projects/core-ui/lazy-popup";
import type { LazyPopupProps } from "@projects/core-ui/lazy-popup";
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  useMenuOpenOnMount,
} from "@projects/core-ui/menu";
import { toast } from "@projects/core-ui/toast";
import { authClient } from "@/lib/auth-client";

import { UserMenuLabel } from "./user-menu-label";

type UserMenuPopupProps = LazyPopupProps & { name: string; email: string };

// The signed-in user's menu, loaded on first use (user-menu.tsx renders a stand-in until then).
export function UserMenuPopup({ name, email, openOnMount, focusTrigger }: UserMenuPopupProps) {
  const navigate = useNavigate();

  const triggerRef = useFocusOnMount(focusTrigger);

  const controller = useMenuOpenOnMount(openOnMount);

  const goAccount = useCallback(() => {
    void navigate({ to: "/account" });
  }, [navigate]);

  // Returning the promise keeps the item pending; a rejection keeps the menu open.
  const signOut = useCallback(async () => {
    const { error } = await authClient.signOut();

    if (error) {
      toast.error(error.message ?? "Failed to sign out");

      throw new Error(error.message);
    }

    await navigate({ to: "/" });
  }, [navigate]);

  return (
    <Menu controller={controller}>
      <MenuTrigger ref={triggerRef} aria-label={`Account menu for ${name}`}>
        <UserMenuLabel name={name} />
      </MenuTrigger>

      <MenuContent className="bg-card">
        <MenuGroup>
          <MenuGroupLabel>{email}</MenuGroupLabel>
          <MenuSeparator />
          <MenuItem onSelect={goAccount}>Account</MenuItem>
          <MenuItem
            destructive
            data-agent-confirm="Signs you out on this device"
            onSelect={signOut}
          >
            Sign out
          </MenuItem>
        </MenuGroup>
      </MenuContent>
    </Menu>
  );
}
