#!/usr/bin/env bun
/**
 * Fails when the Worker's bundle holds UI code: React, react-dom, ui-sdk, core-ui,
 * room-client or any .tsx file. The lint keeps UI imports out of each module the Worker
 * bundles (server-safe-modules.ts), but only module by module; this reads what esbuild
 * actually bundled, from the metafile scripts/build.ts writes (dist/meta.json).
 *
 *   bun run build && bun scripts/check-bundle.ts     (root: `bun check:worker-bundle`)
 */
import { type } from "arktype";
import path from "node:path";

// The part of esbuild's metafile this reads: each bundled input, by path.
const metafile = type({ inputs: "Record<string, object>" });

const UI_INPUT = [
  /(^|\/)node_modules\/(react|react-dom|lucide-react)\//,
  /(^|\/)node_modules\/@ui-sdk\//,
  /(^|\/)(packages\/|node_modules\/@projects\/)(core-ui|room-client)\//,
  /\.tsx$/,
];

// The bundle inputs that are UI code.
export function uiInputs(inputs: ReadonlyArray<string>): Array<string> {
  return inputs.filter((input) => UI_INPUT.some((pattern) => pattern.test(input)));
}

const main = async (): Promise<void> => {
  const metaPath = path.join(import.meta.dir, "../dist/meta.json");
  const file = Bun.file(metaPath);

  if (!(await file.exists())) {
    console.error(
      `${metaPath} is missing: build the Worker first (bun --filter rooms-worker build).`,
    );
    process.exit(1);
  }

  const meta = metafile.assert(await file.json());
  const found = uiInputs(Object.keys(meta.inputs));

  if (found.length > 0) {
    console.error(
      `The rooms-worker bundle holds UI code, which must never reach workerd:\n${found.map((input) => `  ${input}`).join("\n")}\nFind the import that pulls it in (a server-safe module importing a component or hook) and move the code it needs into a module without UI.`,
    );
    process.exit(1);
  }

  console.log(`rooms-worker bundle: ${Object.keys(meta.inputs).length} inputs, no UI code.`);
};

if (import.meta.main) {
  await main();
}
