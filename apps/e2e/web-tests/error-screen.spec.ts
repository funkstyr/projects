import { expect, test } from "@playwright/test";

// The signed-in app's render error: the error screen, and a crash report to apps/server's
// beacon, which logs it (204). The home page throws on `?crash-test` (game-shell's CrashProbe)
// in the browser only, so the server render is the normal page.
test("a render error shows the error screen and reports to the server", async ({ page }) => {
  const report = page.waitForRequest(
    (request) => request.url().endsWith("/client-errors") && request.method() === "POST",
  );

  await page.goto("/?crash-test", { waitUntil: "load" });

  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();

  const sent = await report;

  expect(JSON.parse(sent.postData() ?? "null")).toMatchObject({
    kind: "boundary",
    message: "crash-test: a render error on purpose",
  });
  expect((await sent.response())?.status()).toBe(204);
});
