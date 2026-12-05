import { afterAll, describe, expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { uncoveredImports } from "./import-closure";
import { SERVER_SAFE_MODULES } from "./server-safe-modules";

const ROOT = resolve(import.meta.dir, "..");

// The lint override bans UI imports only in the files it lists, and
// no-restricted-imports doesn't follow imports: a listed module importing an
// unlisted one would let that one pull React into the rooms-worker.
describe("the server-safe module lists", () => {
  test.each(Object.entries(SERVER_SAFE_MODULES))(
    "%s modules import only modules on the same list",
    (_, globs) => {
      expect(uncoveredImports(ROOT, globs)).toEqual([]);
    },
  );
});

describe("uncoveredImports", () => {
  const dir = mkdtempSync(join(tmpdir(), "import-closure-"));

  const write = (files: Record<string, string>) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
  };

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  write({
    "src/room.ts": [
      'import { deal } from "./engine";',
      'import { label } from "./card/labels";',
      'import type { Props } from "./card/card-face";',
      'export { score } from "./strategy";',
    ].join("\n"),
    "src/engine.ts": "export const deal = 1;",
    "src/card/labels.ts": 'import { useRow } from "./use-row";\nexport const label = useRow;',
    "src/card/use-row.ts": "export const useRow = 1;",
    "src/card/card-face.tsx": "export type Props = {};",
    "src/strategy/index.ts": "export const score = 1;",
  });

  test("lists each unlisted module a listed one imports, and who imports it", () => {
    expect(uncoveredImports(dir, ["src/room.ts", "src/engine.ts"])).toEqual([
      { module: "src/card/labels.ts", importedBy: "src/room.ts" },
      { module: "src/card/use-row.ts", importedBy: "src/card/labels.ts" },
      { module: "src/strategy/index.ts", importedBy: "src/room.ts" },
    ]);
  });

  // A type-only import is erased from the bundle.
  test("ignores type-only imports and passes a closed list", () => {
    expect(
      uncoveredImports(dir, ["src/room.ts", "src/engine.ts", "src/card/*.ts", "src/strategy/**"]),
    ).toEqual([]);
  });
});
