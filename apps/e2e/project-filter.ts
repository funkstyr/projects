// E2E_PROJECTS="rooms,web" picks which Playwright projects run (CI splits the
// suite into parallel jobs this way). A name that matches no project throws, so
// a typo or a project missing from CI's groups can't silently run nothing.
export function projectFilter(
  value: string | undefined,
  projects: ReadonlyArray<string>,
): (...names: Array<string>) => boolean {
  const only = value?.split(",").filter((name) => name !== "") ?? [];

  const unknown = only.filter((name) => !projects.includes(name));

  if (unknown.length > 0) {
    const names = unknown.map((name) => `"${name}"`).join(", ");
    const which = unknown.length === 1 ? "matches" : "match";

    throw new Error(
      `E2E_PROJECTS names ${names}, which ${which} no project (${projects.join(", ")})`,
    );
  }

  return (...names) => only.length === 0 || names.some((name) => only.includes(name));
}
