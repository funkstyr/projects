#!/usr/bin/env bun
import { gzipSync } from "bun";
/**
 * Measures the gzipped JS and CSS each built app ships, and which of it a
 * first visit downloads (the initial load: entry JS, CSS and preloads), then:
 *
 *   bun scripts/bundle-report.ts                 # print the sizes
 *
 * - `BUNDLE_SIZES=<path>` writes the sizes and initial-load assets as JSON
 *   (CI keeps main's as an artifact).
 * - `BUNDLE_BASE=<path>` reads main's sizes to compare against; missing is
 *   fine, the section then says there's nothing to compare yet.
 * - `BUNDLE_REPORT=<path>` writes the bundle section of the PR quality
 *   report (JSON; `bun scripts/quality-report.ts` renders it).
 * - `BUNDLE_OK=true` when the PR has the `bundle-ok` label.
 * - `BUNDLE_BASE_EXACT=true` when `BUNDLE_BASE` was recorded for the PR's base
 *   commit; otherwise growth past the budget only warns.
 *
 * Run after `bun run build`. With a report and main's sizes, fails when an
 * app's gzipped JS grew past the budget (10 kB), or its initial load past
 * 5 kB, and `BUNDLE_OK` isn't set, after writing the section.
 */
import { existsSync } from "node:fs";
import { z } from "zod";

import { assetKey, initialLoad, kb, renderBundleSection } from "./bundle-size";
import type { AppSizes, BundleRecord, BundleSizes, InitialSizes } from "./bundle-size";
import {
  entryProblem,
  htmlEntryAssets,
  initialLoadAssets,
  normalizeBase,
  startManifestEntryAssets,
  staticImports,
} from "./initial-load";
import { writeQualityFile } from "./quality-section";

// apps/static's Vite base (vite.config.ts), which its index.html hrefs start with.
const STATIC_BASE = normalizeBase(process.env["VITE_BASE_PATH"] ?? "/projects/");

// TanStack Start writes the client's per-route assets into the server build.
const START_MANIFEST = new Bun.Glob("apps/web/dist/server/assets/_tanstack-start-manifest_v-*.js");

// The route every page renders inside, so what loads on any first visit.
const ROOT_ROUTE = "__root__";

const sizesSchema = z.record(z.string(), z.record(z.string(), z.number()));

const recordSchema = z.object({
  sizes: sizesSchema,
  initial: sizesSchema,
});

const startRouteSchema = z.object({
  css: z.array(z.string()).optional(),
  preloads: z.array(z.string()).optional(),
  scripts: z
    .array(z.object({ attrs: z.object({ src: z.string().optional() }).optional() }))
    .optional(),
});

// The manifest module exports a function that builds a plain data object.
const startManifestModuleSchema = z.object({
  tsrStartManifest: z.function({
    input: [],
    output: z.object({ routes: z.record(z.string(), startRouteSchema) }),
  }),
});

const measure = async (dir: string, only?: ReadonlyArray<string>): Promise<AppSizes> => {
  if (!existsSync(dir)) {
    return {};
  }

  const files = only ?? (await Array.fromAsync(new Bun.Glob("**/*.{js,css}").scan({ cwd: dir })));

  const measured = await Promise.all(
    files.map(async (file) => {
      const bytes = await Bun.file(`${dir}/${file}`).bytes();

      return [assetKey(file), gzipSync(bytes).byteLength] as const;
    }),
  );

  const sizes: AppSizes = {};

  for (const [key, bytes] of measured) {
    sizes[key] = (sizes[key] ?? 0) + bytes;
  }

  return sizes;
};

// Main's runs before the initial load was recorded wrote the sizes alone.
const readBase = async (path: string | undefined): Promise<BundleRecord | undefined> => {
  if (path === undefined) {
    return undefined;
  }

  const file = Bun.file(path);

  if (!(await file.exists())) {
    return undefined;
  }

  const json: unknown = await file.json();
  const record = recordSchema.safeParse(json);

  return record.success ? record.data : { sizes: sizesSchema.parse(json), initial: {} };
};

const staticEntryAssets = async (): Promise<Array<string> | undefined> => {
  const html = Bun.file("apps/static/dist/index.html");

  return (await html.exists()) ? htmlEntryAssets(await html.text(), STATIC_BASE) : undefined;
};

const webEntryAssets = async (): Promise<Array<string> | undefined> => {
  const [manifest] = await Array.fromAsync(START_MANIFEST.scan());

  if (manifest === undefined) {
    return undefined;
  }

  const module: unknown = await import(`${process.cwd()}/${manifest}`);
  const root = startManifestModuleSchema.parse(module).tsrStartManifest().routes[ROOT_ROUTE];

  return root === undefined ? undefined : startManifestEntryAssets(root);
};

// The client assets each app serves (apps/web's dist/server never reaches a
// browser), and where its first visit starts.
const APPS = [
  { app: "static", dir: "apps/static/dist", entryAssets: staticEntryAssets },
  { app: "web", dir: "apps/web/dist/client", entryAssets: webEntryAssets },
] as const;

type App = (typeof APPS)[number];

// Only for a built app: a missing or partial entry fails the run rather than measuring 0 kB.
const measureInitial = async ({ app, dir, entryAssets }: App): Promise<AppSizes> => {
  const entries = await entryAssets();
  const problem = entryProblem(app, entries);

  if (problem !== undefined || entries === undefined) {
    throw new Error(problem);
  }

  const code = new Map(
    await Promise.all(
      (await Array.fromAsync(new Bun.Glob("**/*.js").scan({ cwd: dir }))).map(
        async (file) => [file, await Bun.file(`${dir}/${file}`).text()] as const,
      ),
    ),
  );

  const assets = initialLoadAssets(entries, (path) => staticImports(code.get(path) ?? ""));

  return measure(dir, assets);
};

const measured = await Promise.all(
  APPS.map(async (app) => {
    const sizes = await measure(app.dir);

    return Object.keys(sizes).length === 0
      ? []
      : [[app.app, sizes, await measureInitial(app)] as const];
  }),
);

const built = measured.flat();

const current: BundleRecord = {
  sizes: Object.fromEntries(built.map(([app, sizes]) => [app, sizes])) satisfies BundleSizes,
  initial: Object.fromEntries(
    built.map(([app, , initial]) => [app, initial]),
  ) satisfies InitialSizes,
};

for (const [app, sizes, initial] of built) {
  const total = Object.values(sizes).reduce((a, b) => a + b, 0);

  console.log(
    `${app}: ${kb(total)} gzipped across ${Object.keys(sizes).length} assets, ${kb(initialLoad(initial))} initial load`,
  );
}

if (process.env["BUNDLE_SIZES"]) {
  await Bun.write(process.env["BUNDLE_SIZES"], JSON.stringify(current, null, 2));
}

const reportPath = process.env["BUNDLE_REPORT"];

if (reportPath) {
  const base = await readBase(process.env["BUNDLE_BASE"]);
  const bundleOk = process.env["BUNDLE_OK"] === "true";
  // Set by CI: "true" when main's sizes came from the run for the PR's base commit.
  const baseIsPrBase = process.env["BUNDLE_BASE_EXACT"] === "true";
  const section = renderBundleSection({ base, current, bundleOk, baseIsPrBase });

  await writeQualityFile(reportPath, section);

  if (section.status === "fail") {
    console.error(`\n${section.body}`);
    process.exit(1);
  }
}
