import { describe, expect, test } from "vitest";

import { uiInputs } from "./check-bundle";

describe("uiInputs", () => {
  test("names React, react-dom, ui-sdk, core-ui, room-client and any .tsx among the bundle's inputs", () => {
    expect(
      uiInputs([
        "src/worker.ts",
        "../../packages/room-server/dist/debounce.js",
        "../../node_modules/.bun/react@19.2.0/node_modules/react/index.js",
        "../../node_modules/.bun/react-dom@19.2.0/node_modules/react-dom/client.js",
        "../../node_modules/.bun/@ui-sdk+core@1.0.0/node_modules/@ui-sdk/core/dist/index.js",
        "../../packages/core-ui/dist/button.js",
        "../../packages/room-client/dist/use-room-socket.js",
        "../../node_modules/@projects/room-client/dist/decode-failures.js",
        "../../packages/royalty/src/hand/fan-hand.tsx",
        "arktype:~arktype/schema1abc",
      ]),
    ).toEqual([
      "../../node_modules/.bun/react@19.2.0/node_modules/react/index.js",
      "../../node_modules/.bun/react-dom@19.2.0/node_modules/react-dom/client.js",
      "../../node_modules/.bun/@ui-sdk+core@1.0.0/node_modules/@ui-sdk/core/dist/index.js",
      "../../packages/core-ui/dist/button.js",
      "../../packages/room-client/dist/use-room-socket.js",
      "../../node_modules/@projects/room-client/dist/decode-failures.js",
      "../../packages/royalty/src/hand/fan-hand.tsx",
    ]);
  });

  test("passes the Room runtime, the games' Room code and arktype's validators", () => {
    expect(
      uiInputs([
        "src/room-object.ts",
        "../../packages/room-protocol/dist/kinds.js",
        "../../packages/royalty/dist/room.js",
        "../../node_modules/.bun/arktype@2.1.0/node_modules/arktype/out/index.js",
        "../../node_modules/.bun/reactive-thing@1.0.0/node_modules/reactive-thing/index.js",
      ]),
    ).toEqual([]);
  });
});
