// The web and static apps share most of their routes file for file. A route present in both
// must match, except for the line importing each app's own room backend; the allowlist names
// the routes that may differ (each app's shell and providers) and the routes only one app has.

// Route file name (relative to src/routes) → why the exception holds.
export type RouteAllowlist = {
  differs: ReadonlyMap<string, string>;
  webOnly: ReadonlyMap<string, string>;
  staticOnly: ReadonlyMap<string, string>;
};

export type RouteFiles = ReadonlyMap<string, string>;

const WEB = "apps/web/src/routes";
const STATIC = "apps/static/src/routes";

// Each app imports `roomBackend` from its own module; that line, and the blank lines that
// separate import groups (which move with it), are all a shared route may differ by.
const BACKEND_IMPORT = /^import \{ roomBackend \} from "[^"]+";$/;

function normalized(source: string): string {
  return source
    .split("\n")
    .filter((line) => line.trim() !== "" && !BACKEND_IMPORT.test(line))
    .join("\n");
}

function oneSided(
  files: RouteFiles,
  other: RouteFiles,
  allowed: ReadonlyMap<string, string>,
  [here, there, list]: readonly [string, string, string],
): Array<string> {
  const missing = [...files.keys()].flatMap((file) =>
    other.has(file) || allowed.has(file)
      ? []
      : [`${file} is in ${here} but not ${there}: add it to both, or to ${list} with a reason`],
  );

  const stale = [...allowed.keys()].flatMap((file) =>
    files.has(file) && !other.has(file)
      ? []
      : [`${file} is allowed in ${list} but is not only in ${here}: remove it`],
  );

  return [...missing, ...stale];
}

export function routeParityProblems(
  web: RouteFiles,
  stat: RouteFiles,
  allow: RouteAllowlist,
): Array<string> {
  const shared = [...web.keys()].filter((file) => stat.has(file)).toSorted();

  const differing = shared.flatMap((file) => {
    const same = normalized(web.get(file) ?? "") === normalized(stat.get(file) ?? "");

    if (allow.differs.has(file)) {
      return same
        ? [`${file} is allowed to differ but is the same in both apps: remove it from DIFFERS`]
        : [];
    }

    return same
      ? []
      : [`${file} differs between apps/web and apps/static: make the same change in both`];
  });

  const staleDiffers = [...allow.differs.keys()].flatMap((file) =>
    shared.includes(file)
      ? []
      : [`${file} is allowed to differ but is not in both apps: remove it from DIFFERS`],
  );

  return [
    ...differing,
    ...staleDiffers,
    ...oneSided(web, stat, allow.webOnly, [WEB, STATIC, "WEB_ONLY"]),
    ...oneSided(stat, web, allow.staticOnly, [STATIC, WEB, "STATIC_ONLY"]),
  ];
}
