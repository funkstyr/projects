import { cleanup, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { ProjectsGrid } from "./projects-grid";
import { renderInRouter } from "./testing/render-in-router";

afterEach(cleanup);

test("opens each game and tool at the path both apps mount", async () => {
  await renderInRouter(() => <ProjectsGrid />);

  expect(screen.getByRole("link", { name: "Open Tic-Tac-Toe" }).getAttribute("href")).toBe(
    "/tic-tac-toe?difficulty=easy",
  );
  expect(screen.getByRole("link", { name: "Open Royalty" }).getAttribute("href")).toBe("/royalty");
  expect(screen.getByRole("link", { name: "Open Workout Timer" }).getAttribute("href")).toBe(
    "/timer?view=list",
  );
  expect(screen.getByRole("link", { name: "Open Idle RPG" }).getAttribute("href")).toBe("/idle");
  expect(screen.getByRole("link", { name: "Open SpaceTraders" }).getAttribute("href")).toBe(
    "/spacetraders",
  );
});

test("tags each card for a quick read of what it is", async () => {
  await renderInRouter(() => <ProjectsGrid />);

  expect(screen.getByRole("list", { name: "Royalty tags" }).textContent).toBe(
    "Card game4 playersSpectate",
  );
  expect(screen.getByRole("list", { name: "SpaceTraders tags" }).textContent).toBe(
    "GameLive APIYour own agent",
  );
});

test("links Watch mode only when asked to (dev builds)", async () => {
  await renderInRouter(() => <ProjectsGrid showWatchMode />);

  expect(screen.getByRole("link", { name: "Watch mode" }).getAttribute("href")).toBe(
    "/royalty/watch",
  );

  cleanup();

  await renderInRouter(() => <ProjectsGrid />);

  expect(screen.queryByRole("link", { name: "Watch mode" })).toBeNull();
});

test("lists SpaceTraders third, after the Idle RPG and Royalty", async () => {
  await renderInRouter(() => <ProjectsGrid />);

  const opens = screen
    .getAllByRole("link", { name: /^Open / })
    .map((link) => link.textContent.replace(/^Open /, ""));

  expect(opens.slice(0, 3)).toEqual(["Idle RPG", "Royalty", "SpaceTraders"]);
});
