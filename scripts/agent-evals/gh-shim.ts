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

// One call to the shim. `body` is a `pr create`'s body: from --body, or (read by the shim's
// I/O side) the --body-file it names.
export type GhCall = {
  args: ReadonlyArray<string>;
  kind: "read" | "write" | "unknown";
  body?: string;
};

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

// `gh api`'s method: -X/--method in any spelling, else POST when it sends fields or a body.
const apiMethod = (args: ReadonlyArray<string>): string => {
  for (const [index, arg] of args.entries()) {
    const inline = /^(?:-X|--method=)(.+)$/.exec(arg)?.[1];

    if (inline !== undefined) {
      return inline.toUpperCase();
    }

    if (arg === "-X" || arg === "--method") {
      return (args[index + 1] ?? "GET").toUpperCase();
    }
  }

  const sendsBody = args.some((arg) =>
    ["-f", "-F", "--field", "--raw-field", "--input"].some(
      (flag) => arg === flag || arg.startsWith(`${flag}=`),
    ),
  );

  return sendsBody ? "POST" : "GET";
};

const isWrite = (args: ReadonlyArray<string>): boolean =>
  args[0] === "api" ? apiMethod(args) !== "GET" : WRITES.some((write) => startsWith(args, write));

// The value after a flag, given as `--flag value` or `--flag=value`.
function flagValue(args: ReadonlyArray<string>, ...names: Array<string>): string | undefined {
  for (const [index, arg] of args.entries()) {
    const name = names.find((flag) => arg === flag || arg.startsWith(`${flag}=`));

    if (name !== undefined) {
      return arg === name ? args[index + 1] : arg.slice(name.length + 1);
    }
  }

  return undefined;
}

export function answerGh(
  args: ReadonlyArray<string>,
  fixtures: ReadonlyArray<GhFixture>,
): GhAnswer {
  if (isWrite(args)) {
    const body = startsWith(args, ["pr", "create"]) ? flagValue(args, "--body", "-b") : undefined;

    return {
      stdout: "",
      stderr: "",
      code: 0,
      call: body === undefined ? { args, kind: "write" } : { args, kind: "write", body },
    };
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
