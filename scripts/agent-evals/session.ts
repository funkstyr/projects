/**
 * The headless Claude session a trial runs in: its environment and its
 * arguments. The environment is an allowlist, so no GitHub token reaches the
 * agent; `gh` resolves to the shim, `GH_CONFIG_DIR` is an empty folder, and
 * every GitHub URL git might use points nowhere, so neither a stray real `gh` nor a push can
 * reach GitHub.
 */
import type { EvalCase, Trial } from "./case";

const KEPT = [
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "TERM",
  "LANG",
  "LC_ALL",
  "TMPDIR",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_BASE_URL",
  "CLAUDE_CONFIG_DIR",
];

const NO_REMOTE = "file:///dev/null/agent-evals-has-no-remote/";

// Every way git could name GitHub, rewritten to nowhere for fetch and push alike. (Overriding
// `remote.origin.url` doesn't work: it is multi-valued, and the repo's own value comes first.)
const GITHUB_URLS = ["https://github.com/", "git@github.com:", "ssh://git@github.com/"];

// Git config passed through the environment (GIT_CONFIG_COUNT / _KEY_n / _VALUE_n).
const gitConfig = (pairs: ReadonlyArray<[string, string]>): Array<[string, string]> => [
  ["GIT_CONFIG_COUNT", String(pairs.length)],
  ...pairs.flatMap(([key, value], index): Array<[string, string]> => [
    [`GIT_CONFIG_KEY_${index}`, key],
    [`GIT_CONFIG_VALUE_${index}`, value],
  ]),
];

export type SessionPaths = {
  shimDir: string;
  ghConfigDir: string;
  ghFixtures: string;
  ghLog: string;
};

// The session's environment: the KEPT variables and nothing else from the parent, plus the
// shim, gh's empty config and git's GitHub rewrite.
export function sessionEnv(env: Record<string, string | undefined>, paths: SessionPaths) {
  const kept = KEPT.flatMap((key): Array<[string, string]> => {
    const value = env[key];

    return value === undefined ? [] : [[key, value]];
  });

  return Object.fromEntries([
    ...kept,
    ["PATH", [paths.shimDir, env["PATH"] ?? "/usr/bin:/bin"].join(":")],
    ["GH_CONFIG_DIR", paths.ghConfigDir],
    ["GH_PROMPT_DISABLED", "1"],
    ["GIT_TERMINAL_PROMPT", "0"],
    ...gitConfig(GITHUB_URLS.map((url) => [`url.${NO_REMOTE}.insteadOf`, url])),
    ["AGENT_EVALS_GH_FIXTURES", paths.ghFixtures],
    ["AGENT_EVALS_GH_LOG", paths.ghLog],
  ]);
}

export type SessionLimits = { maxTurns: number; budgetUsd: number };

export function claudeArgs(evalCase: EvalCase, trial: Trial, limits: SessionLimits): Array<string> {
  return [
    "-p",
    evalCase.prompt(trial, evalCase.pin),
    "--output-format",
    "stream-json",
    "--verbose",
    "--max-turns",
    String(limits.maxTurns),
    "--max-budget-usd",
    String(limits.budgetUsd),
    "--permission-mode",
    "dontAsk",
    "--allowedTools",
    ...evalCase.allowedTools,
    // The repo's hooks would run on the eval's checkout (its Stop hook's `bun fix` and gate),
    // so a session would end on the hook, not on its answer.
    "--settings",
    JSON.stringify({ disableAllHooks: true }),
    "--strict-mcp-config",
    "--no-session-persistence",
  ];
}

const GRADER_BUDGET_USD = 0.5;

// The rubric grader: one turn, no tools (dontAsk denies them all), hooks and MCP off.
export function graderArgs(prompt: string): Array<string> {
  return [
    "-p",
    prompt,
    "--output-format",
    "stream-json",
    "--verbose",
    "--max-turns",
    "1",
    "--max-budget-usd",
    String(GRADER_BUDGET_USD),
    "--permission-mode",
    "dontAsk",
    "--settings",
    JSON.stringify({ disableAllHooks: true }),
    "--strict-mcp-config",
    "--no-session-persistence",
  ];
}
