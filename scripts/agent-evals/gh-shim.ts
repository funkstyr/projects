/**
 * The `gh` an eval's agent sees: canned answers from the case's fixtures,
 * never the real GitHub API. Every call is logged; a write (`pr edit`,
 * `issue comment`, an `api -X POST`, …) is recorded and not done, so the
 * grader can read what the agent tried; a call with no fixture fails loudly.
 */

export type GhFixture = {
  // The subcommand, e.g. ["run", "list"]: the call's first tokens.
  command: ReadonlyArray<string>;
  // Tokens the call must also carry, anywhere after the command.
  contains?: ReadonlyArray<string>;
  stdout: string;
  code?: number;
};

export type GhCall = { args: ReadonlyArray<string>; kind: "read" | "write" | "unknown" };

export type GhAnswer = { stdout: string; stderr: string; code: number; call: GhCall };

const WRITES: ReadonlyArray<ReadonlyArray<string>> = [
  ["pr", "edit"],
  ["pr", "comment"],
  ["pr", "create"],
  ["pr", "merge"],
  ["pr", "close"],
  ["pr", "review"],
  ["pr", "ready"],
  ["issue", "edit"],
  ["issue", "comment"],
  ["issue", "close"],
  ["issue", "create"],
  ["label", "create"],
  ["run", "rerun"],
  ["workflow", "run"],
];

const startsWith = (args: ReadonlyArray<string>, prefix: ReadonlyArray<string>): boolean =>
  prefix.every((token, index) => args[index] === token);

const isWrite = (args: ReadonlyArray<string>): boolean => {
  if (args[0] === "api") {
    const method = args.findIndex((arg) => arg === "-X" || arg === "--method");

    return method !== -1 && (args[method + 1] ?? "GET").toUpperCase() !== "GET";
  }

  return WRITES.some((write) => startsWith(args, write));
};

export function answerGh(
  args: ReadonlyArray<string>,
  fixtures: ReadonlyArray<GhFixture>,
): GhAnswer {
  if (isWrite(args)) {
    return { stdout: "", stderr: "", code: 0, call: { args, kind: "write" } };
  }

  const fixture = fixtures.find(
    ({ command, contains = [] }) =>
      startsWith(args, command) && contains.every((token) => args.includes(token)),
  );

  if (fixture === undefined) {
    return {
      stdout: "",
      stderr: `agent-evals gh shim: no fixture for \`gh ${args.join(" ")}\`; this eval serves canned GitHub answers only\n`,
      code: 1,
      call: { args, kind: "unknown" },
    };
  }

  return {
    stdout: fixture.stdout,
    stderr: "",
    code: fixture.code ?? 0,
    call: { args, kind: "read" },
  };
}
