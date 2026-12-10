import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

// The shared Claude Code permissions (.claude/settings.json), resolved the way Claude Code does
// for a Bash command: a deny rule wins, then an ask rule, then an allow rule; anything else
// falls to the session's mode. `*` matches any text, spaces included, and a trailing ` *` also
// matches the bare command. This approximates Claude Code's matcher to pin what the rules mean;
// the live check is in the PR that set them (#527).

const ROOT = path.join(import.meta.dir, "..");

const settingsSchema = z.object({
  permissions: z.object({
    allow: z.array(z.string()),
    ask: z.array(z.string()),
    deny: z.array(z.string()),
  }),
});

const { permissions } = settingsSchema.parse(
  JSON.parse(readFileSync(path.join(ROOT, ".claude/settings.json"), "utf8")),
);

type Verdict = "deny" | "ask" | "allow" | "unlisted";

const escape = (text: string): string => text.replaceAll(/[.+?^${}()|[\]\\]/g, String.raw`\$&`);

function bashRule(rule: string): RegExp | undefined {
  const body = /^Bash\((.*)\)$/s.exec(rule)?.[1];

  if (body === undefined) {
    return undefined;
  }

  const bare = body.endsWith(" *") ? `(?: .*)?` : "";
  const head = bare === "" ? body : body.slice(0, -2);

  return new RegExp(`^${head.split("*").map(escape).join(".*")}${bare}$`, "s");
}

const matches = (rules: ReadonlyArray<string>, command: string): boolean =>
  rules.some((rule) => bashRule(rule)?.test(command) === true);

function verdict(command: string): Verdict {
  if (matches(permissions.deny, command)) {
    return "deny";
  }

  if (matches(permissions.ask, command)) {
    return "ask";
  }

  return matches(permissions.allow, command) ? "allow" : "unlisted";
}

// Every `gh …` command the skills and agent docs give, from inline code and shell blocks.
function documentedGhCommands(): Array<string> {
  const skillDocs = readdirSync(path.join(ROOT, ".claude/skills"), { recursive: true })
    .map(String)
    .filter((file) => file.endsWith(".md"))
    .map((file) => path.join(".claude/skills", file));

  const agentDocs = readdirSync(path.join(ROOT, "docs/agents"))
    .filter((file) => file.endsWith(".md"))
    .map((file) => path.join("docs/agents", file));

  const commands = new Set<string>();

  for (const doc of [...skillDocs, ...agentDocs]) {
    const text = readFileSync(path.join(ROOT, doc), "utf8");

    for (const [, span] of text.matchAll(/`(gh [^`\n]+)`/g)) {
      commands.add(span?.trim() ?? "");
    }

    for (const [, line] of text.matchAll(/^\s*(gh [^\n#]+)/gm)) {
      commands.add(line?.trim() ?? "");
    }
  }

  commands.delete("");

  return [...commands].toSorted();
}

describe("the shared agent permissions", () => {
  test("no longer allow every gh command", () => {
    expect(permissions.allow).not.toContain("Bash(gh *)");
  });

  // #527's acceptance commands, and the other spellings of the same writes.
  test.each([
    "gh api -X PUT repos/funkstyr/projects/pulls/1/merge",
    "gh api -XPUT repos/funkstyr/projects/pulls/1/merge",
    "gh api --method=put repos/funkstyr/projects/pulls/1/merge",
    "gh api repos/funkstyr/projects/pulls/1/merge -X PUT -f merge_method=squash",
    "gh api --method DELETE repos/funkstyr/projects/git/refs/heads/main",
    "gh api -X delete repos/funkstyr/projects/issues/comments/1",
    "gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: \"x\"}) { clientMutationId } }'",
    "gh pr edit 589 --add-label automerge-override",
    "git commit --no-verify -m wip",
    "git commit -n -m wip",
    "git commit -am wip -n",
    "git push --no-verify origin issue/1-x",
    "LEFTHOOK=0 git push origin issue/1-x",
    "LEFTHOOK=0 git commit -m wip",
    "git -c core.hooksPath=/dev/null commit -m wip",
    "git config core.hooksPath /tmp/none",
  ])("deny %p", (command) => {
    expect(verdict(command)).toBe("deny");
  });

  test.each([
    "gh api repos/{owner}/{repo}/milestones -f title=Sprint",
    "gh api --method POST repos/o/r/issues/1/sub_issues -F sub_issue_id=2",
    "gh api -X PATCH repos/o/r/milestones/3 -f state=closed",
    "gh api repos/o/r/issues --input body.json",
    "gh api graphql -f query='{ viewer { login } }'",
    "gh api repos/o/r/actions/workflows/x.yml/dispatches -fref=main",
    "gh api repos/o/r/issues/1/comments -f=body=hi",
    "gh api repos/o/r/pulls/1/reviews -Fevent=REQUEST_CHANGES",
    "gh run rerun 123",
    "gh pr merge 1 --squash",
    "gh pr review 1 --approve --body-file /tmp/r.md",
    "gh pr edit 1 --remove-label automerge",
    "gh workflow run agent-evals.yml",
  ])("ask %p", (command) => {
    expect(verdict(command)).toBe("ask");
  });

  // The work-issue loop, start to finish.
  test.each([
    "gh issue view 527 --comments",
    "gh issue edit 527 --add-label agent-in-progress",
    "gh issue comment 527 --body-file /tmp/c.md",
    "gh pr create --base main --title 'fix: x' --body-file /tmp/pr.md",
    "gh pr edit 590 --add-label automerge",
    "gh pr checks 590 --watch --fail-fast",
    "gh pr view 590 --json reviews",
    "gh run list --branch main --workflow CI --limit 5",
    "gh run view 1 --log-failed",
    "gh api repos/funkstyr/projects/pulls/590/comments",
    "gh api --paginate repos/funkstyr/projects/issues/524/sub_issues --jq '.[].number'",
    "gh stack link 1 2",
    "git commit -m 'feat: x'",
    "git push -u origin issue/527-x",
  ])("allow (or leave to the mode) %p", (command) => {
    expect(["allow", "unlisted"]).toContain(verdict(command));
  });

  // Steps a doc gives the repo owner, not an agent.
  const forPeople = ["gh secret set AUTOMERGE_TOKEN"];

  test("deny none of the gh commands the skills and agent docs give an agent", () => {
    const commands = documentedGhCommands();

    expect(commands.length).toBeGreaterThan(40);
    expect(commands.filter((command) => verdict(command) === "deny")).toEqual(forPeople);
  });
});
