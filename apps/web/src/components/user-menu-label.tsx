import { initials } from "./initials";

// The account button's text: initials on a phone, the name wider. Hidden from the accessibility
// tree; the button is named "Account menu for <name>".
export function UserMenuLabel({ name }: { name: string }) {
  return (
    <>
      <span aria-hidden className="sm:hidden">
        {initials(name)}
      </span>

      <span aria-hidden className="hidden max-w-48 truncate sm:inline">
        {name}
      </span>
    </>
  );
}
