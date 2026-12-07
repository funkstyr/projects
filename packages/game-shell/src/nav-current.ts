export const selectPathname = (state: { location: { pathname: string } }): string =>
  state.location.pathname;

// A section is current on its own path and everything under it.
export function isCurrent(pathname: string, to: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}

// Home is current only on itself: every path is under it.
export function isHome(pathname: string, to: string): boolean {
  return pathname === to || `${pathname}/` === to;
}
