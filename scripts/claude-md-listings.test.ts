import { describe, expect, test } from "bun:test";

import { checkListings, layoutLinkProblems, parseListings } from "./claude-md-listings";

const fence = "```";

const doc = (...lines: Array<string>): string =>
  ["# pkg", "", fence, ...lines, fence, "", "More text."].join("\n");

const paths = (markdown: string) =>
  parseListings(markdown).flatMap((listing) => listing.entries.map((entry) => entry.path));

describe("parseListings", () => {
  test("reads a src/ tree, dropping comments", () => {
    const markdown = doc(
      "src/",
      "├── engine.ts        # Pure engine",
      "└── routes/  # File routes",
    );

    expect(paths(markdown)).toEqual(["src/", "src/engine.ts", "src/routes/"]);
  });

  test("ignores code blocks that are not trees", () => {
    expect(parseListings(["```sh", "bun test", "```"].join("\n"))).toEqual([]);
  });

  test("nests children under the folder above them", () => {
    const markdown = doc(
      "src/",
      "├── routers/",
      "│   ├── index.ts",
      "│   └── account.ts",
      "└── lib/",
      "    └── parse.ts   # + .test.ts",
    );

    expect(paths(markdown)).toEqual([
      "src/",
      "src/routers/",
      "src/routers/index.ts",
      "src/routers/account.ts",
      "src/lib/",
      "src/lib/parse.ts",
    ]);
  });

  test("splits comma lists and joins continuation lines", () => {
    const markdown = doc(
      "src/",
      "├── engine.ts, engine.test.ts   # Pure",
      "├── play-log.tsx, top-hand.tsx,",
      "│   rules-modal.tsx",
      "└── seat/, tribute/   # ducks",
    );

    expect(paths(markdown)).toEqual([
      "src/",
      "src/engine.ts",
      "src/engine.test.ts",
      "src/play-log.tsx",
      "src/top-hand.tsx",
      "src/rules-modal.tsx",
      "src/seat/",
      "src/tribute/",
    ]);
  });

  test("keeps nested paths and lines outside the tree package-relative", () => {
    const markdown = doc(
      "src/",
      "├── middleware/auth.ts   # Route middleware",
      "└── index.ts",
      "test-bun/               # bun:test integration",
      "drizzle.config.ts",
    );

    expect(paths(markdown)).toEqual([
      "src/",
      "src/middleware/auth.ts",
      "src/index.ts",
      "test-bun/",
      "drizzle.config.ts",
    ]);
  });

  test("records the folders whose contents are listed, and line numbers", () => {
    const [listing] = parseListings(doc("src/", "├── a.ts", "└── lib/", "    └── b.ts"));

    expect(listing?.folders).toEqual(["src/", "src/lib/"]);
    expect(listing?.entries[1]).toEqual({ path: "src/a.ts", line: 5 });
  });
});

describe("checkListings", () => {
  const markdown = doc("src/", "├── engine.ts, engine.test.ts", "└── seat/   # duck");

  test("passes when the listing matches the files", () => {
    const files = ["src/engine.ts", "src/engine.test.ts", "src/seat/seat.tsx", "package.json"];

    expect(checkListings("pkg/CLAUDE.md", markdown, files)).toEqual([]);
  });

  test("fails when a listed file or folder doesn't exist", () => {
    const files = ["src/engine.ts"];

    expect(checkListings("pkg/CLAUDE.md", markdown, files)).toEqual([
      "pkg/CLAUDE.md:5: lists src/engine.test.ts, which does not exist",
      "pkg/CLAUDE.md:6: lists src/seat/, which does not exist",
    ]);
  });

  test("a folder entry needs a folder, a file entry a file", () => {
    const listing = doc("src/", "└── seat.ts");

    expect(checkListings("pkg/CLAUDE.md", listing, ["src/seat.ts/x.ts"])).toEqual([
      "pkg/CLAUDE.md:5: lists src/seat.ts, which does not exist",
    ]);
  });

  test("fails when a file in a listed folder isn't listed", () => {
    const files = ["src/engine.ts", "src/engine.test.ts", "src/seat/seat.tsx", "src/bot.ts"];

    expect(checkListings("pkg/CLAUDE.md", markdown, files)).toEqual([
      "pkg/CLAUDE.md:4: src/bot.ts is not listed under src/",
    ]);
  });

  test("unlisted tests, dotfiles and files in unlisted subfolders are fine", () => {
    const files = [
      "src/engine.ts",
      "src/engine.test.ts",
      "src/seat/seat.tsx",
      "src/seat/seat-utils.ts",
      "src/bot.test.tsx",
      "src/.gitkeep",
    ];

    expect(checkListings("pkg/CLAUDE.md", markdown, files)).toEqual([]);
  });
});

describe("layoutLinkProblems", () => {
  const linked = "# pkg\n\nThe file tree is in [LAYOUT.md](LAYOUT.md).\n";

  test("passes a CLAUDE.md that links the LAYOUT.md beside it", () => {
    expect(layoutLinkProblems("pkg/CLAUDE.md", linked, true)).toEqual([]);
  });

  test("passes a CLAUDE.md with no listing and no LAYOUT.md", () => {
    expect(layoutLinkProblems("pkg/CLAUDE.md", "# pkg\n\nGotchas.\n", false)).toEqual([]);
  });

  test("fails a LAYOUT.md its CLAUDE.md doesn't link", () => {
    expect(layoutLinkProblems("pkg/CLAUDE.md", "# pkg\n", true)).toEqual([
      "pkg/CLAUDE.md: doesn't link pkg/LAYOUT.md; add [LAYOUT.md](LAYOUT.md)",
    ]);
  });

  test("fails a link to a LAYOUT.md that isn't there", () => {
    expect(layoutLinkProblems("pkg/CLAUDE.md", linked, false)).toEqual([
      "pkg/CLAUDE.md: links LAYOUT.md, but pkg/LAYOUT.md does not exist",
    ]);
  });

  test("fails a layout listing left in the CLAUDE.md", () => {
    const markdown = doc("src/", "└── engine.ts");

    expect(layoutLinkProblems("pkg/CLAUDE.md", markdown, false)).toEqual([
      "pkg/CLAUDE.md:4: has a layout listing; move it to pkg/LAYOUT.md and link that",
    ]);
  });
});
