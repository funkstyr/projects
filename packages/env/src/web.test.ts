import { expect, test } from "vitest";

import { parseWebEnv } from "./web";

test("with nothing set, the server is localhost:3000 and there is no Room host", () => {
  expect(parseWebEnv({})).toEqual({
    VITE_SERVER_URL: "http://localhost:3000",
    VITE_ROOM_HOST: undefined,
  });
});

test("an empty value counts as unset", () => {
  expect(parseWebEnv({ VITE_SERVER_URL: "", VITE_ROOM_HOST: "" })).toEqual({
    VITE_SERVER_URL: "http://localhost:3000",
    VITE_ROOM_HOST: undefined,
  });
});

test("keeps set URLs exactly as written", () => {
  expect(
    parseWebEnv({
      VITE_SERVER_URL: "https://api.example.com",
      VITE_ROOM_HOST: "https://rooms.example.workers.dev",
      MODE: "production",
      DEV: false,
    }),
  ).toEqual({
    VITE_SERVER_URL: "https://api.example.com",
    VITE_ROOM_HOST: "https://rooms.example.workers.dev",
  });
});

test("a value that isn't a URL fails, naming the variable", () => {
  expect(() => parseWebEnv({ VITE_SERVER_URL: "not a url" })).toThrow(/VITE_SERVER_URL/);
  expect(() => parseWebEnv({ VITE_ROOM_HOST: "rooms" })).toThrow(/VITE_ROOM_HOST/);
});

test("a non-string value fails rather than being ignored", () => {
  expect(() => parseWebEnv({ VITE_ROOM_HOST: true })).toThrow(/VITE_ROOM_HOST/);
});
