import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import config from "../oxlint.config.ts";
import { measureSources } from "./lint-measure";
import { MAX_LINES_CEILINGS, TEST_FILES } from "./max-lines-ceilings";

const linesOf = (file: string): number | undefined =>
  measureSources([{ file, text: readFileSync(file, "utf8") }]).find(
    (measure) => measure.rule === "max-lines",
  )?.value;

describe("max-lines ceilings", () => {
  test("no file is exempt from max-lines: every former exemption has a numeric ceiling", () => {
    const off = (config.overrides ?? []).filter((override) => {
      const rule = override.rules?.["max-lines"];

      return rule === "off" || (Array.isArray(rule) && rule[0] === "off");
    });

    expect(off.map((override) => override.files)).toEqual([]);
  });

  // Ratchets down: when a file shrinks, lower its ceiling to match, so it can't grow back.
  test("holds each source file's ceiling at its current size", () => {
    const sources = Object.entries(MAX_LINES_CEILINGS).filter(([file]) => file !== TEST_FILES);

    expect(Object.fromEntries(sources.map(([file]) => [file, linesOf(file)]))).toEqual(
      Object.fromEntries(sources),
    );
  });
});
