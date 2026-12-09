import { describe, expect, test } from "bun:test";

import { CASES } from "./cases";
import { claudeArgs, graderArgs, sessionEnv } from "./session";

const paths = {
  shimDir: "/s/bin",
  ghConfigDir: "/s/gh",
  ghFixtures: "/s/gh.json",
  ghLog: "/s/gh.jsonl",
};

describe("sessionEnv", () => {
  const env = sessionEnv(
    {
      HOME: "/home/me",
      PATH: "/opt/bin:/usr/bin",
      GH_TOKEN: "ghp_secret",
      GITHUB_TOKEN: "ghs_secret",
      CLAUDECODE: "1",
      ANTHROPIC_API_KEY: "sk-ant",
    },
    paths,
  );

  test("drops every token and the parent session's markers", () => {
    expect(env["GH_TOKEN"]).toBeUndefined();
    expect(env["GITHUB_TOKEN"]).toBeUndefined();
    expect(env["CLAUDECODE"]).toBeUndefined();
  });

  test("keeps what the session needs to run", () => {
    expect(env).toMatchObject({ HOME: "/home/me", ANTHROPIC_API_KEY: "sk-ant" });
  });

  test("puts the shim first, gh's config in an empty folder, and GitHub URLs nowhere", () => {
    expect(env["PATH"]).toBe("/s/bin:/opt/bin:/usr/bin");
    expect(env["GH_CONFIG_DIR"]).toBe("/s/gh");
    expect(env["GIT_CONFIG_KEY_0"]).toContain("agent-evals-has-no-remote");
    expect(env["GIT_CONFIG_VALUE_0"]).toBe("https://github.com/");
  });
});

describe("claudeArgs", () => {
  const e3 = CASES.find(({ id }) => id === "E3");
  const [trial] = e3?.trials ?? [];

  test("runs headless with the case's tools, a turn cap and a budget", () => {
    const args =
      e3 === undefined || trial === undefined
        ? []
        : claudeArgs(e3, trial, { maxTurns: 7, budgetUsd: 0.5 });

    expect(args.slice(0, 1)).toEqual(["-p"]);
    expect(args).toContain("stream-json");
    expect(args.join(" ")).toContain(
      "--max-turns 7 --max-budget-usd 0.5 --permission-mode dontAsk",
    );
    expect(args).toContain("Bash(git diff:*)");
    expect(args).toContain("--strict-mcp-config");
  });

  test("denies changing the installed packages, which the checkout shares with the repo", () => {
    const args =
      e3 === undefined || trial === undefined
        ? []
        : claudeArgs(e3, trial, { maxTurns: 7, budgetUsd: 0.5 });

    const denied = args.slice(args.indexOf("--disallowedTools") + 1);

    expect(denied).toEqual(
      expect.arrayContaining([
        "Bash(bun install:*)",
        "Bash(bun add:*)",
        "Bash(bun remove:*)",
        "Bash(bun update:*)",
      ]),
    );
  });

  test("turns hooks off: the repo's Stop hook would grade the eval's checkout, not the agent", () => {
    const args =
      e3 === undefined || trial === undefined
        ? []
        : claudeArgs(e3, trial, { maxTurns: 7, budgetUsd: 0.5 });

    expect(args.join(" ")).toContain('--settings {"disableAllHooks":true}');
  });
});

describe("graderArgs", () => {
  test("one turn with no tools, and no prompt on the command line (it goes on stdin)", () => {
    const args = graderArgs();

    expect(args.join(" ")).toContain("--max-turns 1");
    expect(args[args.indexOf("--tools") + 1]).toBe("");
    expect(args[1]).toBe("--output-format");
  });
});
