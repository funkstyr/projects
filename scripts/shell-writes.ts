/**
 * The files a shell command writes, read the way a person would: redirects (`>`, `>>`), `tee`,
 * in-place `sed` / `perl`, the destination of `cp` / `mv` / `install` / `ln` / `rsync`,
 * `truncate`, `dd of=`, and the paths `git checkout` / `git restore` overwrite. A `cd` earlier
 * in the command moves where later relative paths point. A heuristic for a guard hook, not a
 * shell parser: quoting is honoured, expansions are not.
 */
import path from "node:path";

const SEPARATORS: ReadonlySet<string> = new Set(["&&", "||", ";", "|", "&", "\n"]);

const DESTINATION_LAST: ReadonlySet<string> = new Set(["cp", "mv", "install", "ln", "rsync"]);

const REDIRECT = /^\d*>>?(.*)$/;

// Words and operators, quotes removed. `a>b` stays one word; REDIRECT splits it later.
function tokenize(command: string): Array<string> {
  const tokens: Array<string> = [];
  let word = "";
  let quote = "";

  const flush = () => {
    if (word !== "") {
      tokens.push(word);
      word = "";
    }
  };

  for (let index = 0; index < command.length; index += 1) {
    const char = command.charAt(index);
    const pair = command.slice(index, index + 2);

    if (quote !== "") {
      if (char === quote) {
        quote = "";
      } else {
        word += char;
      }
    } else if (char === "'" || char === '"') {
      quote = char;
    } else if (pair === "&&" || pair === "||") {
      flush();
      tokens.push(pair);
      index += 1;
    } else if (char === ";" || char === "|" || char === "&" || char === "\n") {
      flush();
      tokens.push(char);
    } else if (char === " " || char === "\t") {
      flush();
    } else {
      word += char;
    }
  }

  flush();

  return tokens;
}

function segments(tokens: ReadonlyArray<string>): Array<Array<string>> {
  const result: Array<Array<string>> = [[]];

  for (const token of tokens) {
    if (SEPARATORS.has(token)) {
      result.push([]);
    } else {
      result.at(-1)?.push(token);
    }
  }

  return result.filter((segment) => segment.length > 0);
}

// A segment's words, and the files its redirects write.
type Redirected = { words: Array<string>; targets: Array<string> };

function splitRedirects(segment: ReadonlyArray<string>): Redirected {
  const words: Array<string> = [];
  const targets: Array<string> = [];

  for (let index = 0; index < segment.length; index += 1) {
    const match = REDIRECT.exec(segment[index] ?? "");

    if (match === null) {
      words.push(segment[index] ?? "");
    } else if (match[1] !== undefined && match[1] !== "") {
      targets.push(match[1]);
    } else if (index + 1 < segment.length) {
      targets.push(segment[index + 1] ?? "");
      index += 1;
    }
  }

  return { words, targets };
}

const isFlag = (word: string): boolean => word.startsWith("-");

const editsInPlace = (program: string, flags: ReadonlyArray<string>): boolean =>
  program === "sed"
    ? flags.some((flag) => flag.startsWith("-i") || flag.startsWith("--in-place"))
    : program === "perl" && flags.some((flag) => /^-[a-zA-Z]*i/.test(flag));

// Operands, leaving out the value that follows each of `valued` (`-s HEAD~1`).
function operandsSkipping(args: ReadonlyArray<string>, valued: ReadonlySet<string>) {
  return args.filter((word, index) => !isFlag(word) && !valued.has(args[index - 1] ?? ""));
}

const RESTORE_VALUED: ReadonlySet<string> = new Set(["-s", "--source"]);

// The paths `git checkout <rev> [--] <path>…` and `git restore <path>…` overwrite, under `-C`.
function gitTargets(args: ReadonlyArray<string>): Array<string> {
  let index = 0;
  let dir = "";

  while (index < args.length && isFlag(args[index] ?? "")) {
    if (args[index] === "-C") {
      dir = args[index + 1] ?? "";
    }

    index += args[index] === "-C" || args[index] === "-c" ? 2 : 1;
  }

  const rest = args.slice(index + 1);
  const dash = rest.indexOf("--");
  const afterDash = dash === -1 ? undefined : rest.slice(dash + 1);

  const under = (paths: ReadonlyArray<string>) => paths.map((file) => path.join(dir, file));

  if (args[index] === "checkout") {
    // Without `--`, the first operand is the revision (or a branch, writing nothing).
    return under(afterDash ?? rest.filter((word) => !isFlag(word)).slice(1));
  }

  if (args[index] === "restore") {
    return under(afterDash ?? operandsSkipping(rest, RESTORE_VALUED));
  }

  return [];
}

function commandTargets(words: ReadonlyArray<string>): Array<string> {
  // Skip leading `NAME=value` assignments and a `sudo`.
  const start = words.findIndex(
    (word) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(word) && word !== "sudo",
  );

  if (start === -1) {
    return [];
  }

  const program = (words[start] ?? "").slice((words[start] ?? "").lastIndexOf("/") + 1);
  const args = words.slice(start + 1);
  const operands = args.filter((word) => !isFlag(word));

  if (program === "tee" || program === "truncate") {
    return operands;
  }

  if (program === "sed" || program === "perl") {
    return editsInPlace(program, args.filter(isFlag)) ? operands : [];
  }

  if (DESTINATION_LAST.has(program)) {
    return operands.slice(-1);
  }

  if (program === "git") {
    return gitTargets(args);
  }

  if (program === "dd") {
    return args.flatMap((word) => (word.startsWith("of=") ? [word.slice(3)] : []));
  }

  return [];
}

// Every file `command` writes, relative to where the command starts (or absolute), with each
// `cd` before it applied.
export function shellWrites(command: string): Array<string> {
  let dir = "";

  return segments(tokenize(command)).flatMap((segment) => {
    const { words, targets } = splitRedirects(segment);

    if (words[0] === "cd" && words[1] !== undefined) {
      dir = path.isAbsolute(words[1]) ? words[1] : path.join(dir, words[1]);

      return [];
    }

    return [...targets, ...commandTargets(words)].map((file) =>
      path.isAbsolute(file) ? path.normalize(file) : path.join(dir, file),
    );
  });
}
