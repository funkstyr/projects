import { defineConfig } from "@hey-api/openapi-ts";

export default defineConfig({
  input: "./spec/spacetraders.json",
  output: "./src/gen",
  plugins: [
    "@hey-api/typescript",
    "valibot",
    { name: "@hey-api/sdk", validator: { response: "valibot" } },
    { name: "@hey-api/client-fetch", throwOnError: true },
    "@tanstack/react-query",
  ],
});
