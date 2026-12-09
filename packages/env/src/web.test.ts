import { expect, test } from "vitest";

import { parseWebEnv } from "./web";

test("with nothing set, the server is localhost:3000 and there is no Room host", () => {
  expect(parseWebEnv({})).toEqual({
    VITE_SERVER_URL: "http://localhost:3000",
    VITE_ROOM_HOST: undefined,
    VITE_GUEST_ROOM_CHAT: false,
  });
});

test("an empty value counts as unset", () => {
  expect(parseWebEnv({ VITE_SERVER_URL: "", VITE_ROOM_HOST: "" })).toEqual({
    VITE_SERVER_URL: "http://localhost:3000",
    VITE_ROOM_HOST: undefined,
    VITE_GUEST_ROOM_CHAT: false,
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
    VITE_GUEST_ROOM_CHAT: false,
  });
});

test("a value that isn't a URL fails, naming the variable", () => {
  expect(() => parseWebEnv({ VITE_SERVER_URL: "not a url" })).toThrow(/VITE_SERVER_URL/);
  expect(() => parseWebEnv({ VITE_ROOM_HOST: "rooms" })).toThrow(/VITE_ROOM_HOST/);
});

test("a non-string value fails rather than being ignored", () => {
  expect(() => parseWebEnv({ VITE_ROOM_HOST: true })).toThrow(/VITE_ROOM_HOST/);
});

test("trims spaces and line breaks around a value, as the old zod check did", () => {
  expect(parseWebEnv({ VITE_SERVER_URL: " https://api.example.com\n" }).VITE_SERVER_URL).toBe(
    "https://api.example.com",
  );
  expect(() => parseWebEnv({ VITE_ROOM_HOST: "   " })).toThrow(/VITE_ROOM_HOST/);
});

test("checks without URL.canParse, which Safari 16 lacks", () => {
  const { canParse } = URL;

  Reflect.deleteProperty(URL, "canParse");

  try {
    expect(parseWebEnv({ VITE_ROOM_HOST: "https://rooms.example.com" }).VITE_ROOM_HOST).toBe(
      "https://rooms.example.com",
    );
    expect(() => parseWebEnv({ VITE_ROOM_HOST: "rooms" })).toThrow(/VITE_ROOM_HOST/);
  } finally {
    Object.assign(URL, { canParse });
  }
});

test("guest Room chat is off unless the var says on, and refuses anything else", () => {
  expect(parseWebEnv({ VITE_GUEST_ROOM_CHAT: "on" }).VITE_GUEST_ROOM_CHAT).toBe(true);
  expect(parseWebEnv({ VITE_GUEST_ROOM_CHAT: "off" }).VITE_GUEST_ROOM_CHAT).toBe(false);
  expect(parseWebEnv({ VITE_GUEST_ROOM_CHAT: "" }).VITE_GUEST_ROOM_CHAT).toBe(false);
  expect(() => parseWebEnv({ VITE_GUEST_ROOM_CHAT: "true" })).toThrow(
    'Invalid environment variable VITE_GUEST_ROOM_CHAT: expected "on" or "off"',
  );
});
