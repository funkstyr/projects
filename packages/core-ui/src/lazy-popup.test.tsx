import { expect, test, vi } from "vitest";

import { lazyModule } from "./lazy-popup";

test("loads once however often it's asked, and remembers what it loaded", async () => {
  const importer = vi.fn<() => Promise<{ name: string }>>(() => Promise.resolve({ name: "menu" }));

  const module = lazyModule(importer);

  expect(module.loaded()).toBeUndefined();

  const [first, second] = await Promise.all([module.load(), module.load()]);

  expect(first).toBe(second);
  expect(module.loaded()).toBe(first);
  expect(importer).toHaveBeenCalledOnce();
});

// A chunk the network dropped shouldn't leave the menu dead for the rest of the visit.
test("tries again after a failed load", async () => {
  const importer = vi
    .fn<() => Promise<{ name: string }>>()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ name: "menu" });

  const module = lazyModule(importer);

  await expect(module.load()).rejects.toThrow("offline");
  await expect(module.load()).resolves.toEqual({ name: "menu" });
  expect(importer).toHaveBeenCalledTimes(2);
});
