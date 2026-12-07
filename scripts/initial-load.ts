// Which built assets a first visit downloads before the app can paint: the
// entry script, its stylesheet, the chunks it preloads and everything those
// import statically. Pure, so scripts/bundle-report.ts does the reading.

/** An asset URL as the page asks for it, relative to the app's dist; undefined when outside the base. */
export function toDistPath(href: string, base: string): string | undefined {
  return href.startsWith(base) ? href.slice(base.length) : undefined;
}

const ATTRIBUTE = (name: string) => new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`);

function attribute(tag: string, name: string): string | undefined {
  return ATTRIBUTE(name).exec(tag)?.[1];
}

const TAGS = /<(script|link)\b[^>]*>/g;

/** A Vite SPA's `index.html`: its module script, modulepreloads and stylesheets, in order. */
export function htmlEntryAssets(html: string, base: string): Array<string> {
  const hrefs = [...html.matchAll(TAGS)].flatMap(([tag, name]) => {
    if (name === "script") {
      const src = attribute(tag, "src");

      return attribute(tag, "type") === "module" && src !== undefined ? [src] : [];
    }

    const rel = attribute(tag, "rel");
    const href = attribute(tag, "href");

    return (rel === "modulepreload" || rel === "stylesheet") && href !== undefined ? [href] : [];
  });

  return unique(hrefs.flatMap((href) => toDistPath(href, base) ?? []));
}

/** The root route of TanStack Start's manifest, as far as the first paint needs it. */
export type StartRootRoute = {
  css?: ReadonlyArray<string>;
  preloads?: ReadonlyArray<string>;
  scripts?: ReadonlyArray<{ attrs?: { src?: string } }>;
};

/** TanStack Start's root route: what every page's HTML loads, whichever route it renders. */
export function startManifestEntryAssets(root: StartRootRoute): Array<string> {
  const scripts = (root.scripts ?? []).flatMap((script) => script.attrs?.src ?? []);

  const hrefs = [...scripts, ...(root.preloads ?? []), ...(root.css ?? [])];

  return unique(hrefs.flatMap((href) => toDistPath(href, "/") ?? []));
}

// Rolldown's minified static imports: `import{a as b}from"./x.js"` and `import"./x.js"`.
const STATIC_IMPORT = /(?:\bfrom|\bimport)\s*"\.\/([^"]+\.js)"/g;

/** The sibling chunks a chunk imports statically, so they load with it; `import()` excluded. */
export function staticImports(code: string): Array<string> {
  return unique([...code.matchAll(STATIC_IMPORT)].flatMap(([, file]) => file ?? []));
}

/**
 * `entries` and every chunk they import statically, transitively, each once. `importsOf` gives
 * a JS asset's imports as sibling file names (chunks share one directory).
 */
export function initialLoadAssets(
  entries: ReadonlyArray<string>,
  importsOf: (path: string) => ReadonlyArray<string>,
): Array<string> {
  const seen = new Set(entries);
  const queue = entries.filter((path) => path.endsWith(".js"));

  for (let path = queue.shift(); path !== undefined; path = queue.shift()) {
    const dir = path.slice(0, path.lastIndexOf("/") + 1);

    for (const file of importsOf(path)) {
      const next = `${dir}${file}`;

      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }

  return [...seen];
}

function unique(values: ReadonlyArray<string>): Array<string> {
  return [...new Set(values)];
}
