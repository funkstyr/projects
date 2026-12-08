# The `automerge` label

A PR labelled `automerge` squash-merges itself once `main`'s required checks (`check`, `e2e`) pass. `e2e` also fails when `workflow-lint` (actionlint and zizmor) has a finding. The `Automerge` workflow (`.github/workflows/automerge.yml`) does it with GitHub's own auto-merge.

## Who applies it

**The maintainer, or the coding agent when the PR is low or medium risk (below).** The agent decides when it opens the PR (`work-issue`), adds the label with `gh pr edit <n> --add-label automerge`, and says which tier and why in the PR body:

> **Medium risk → `automerge`:** a Royalty UI change in one package, ~400 lines, PR media posted, phone e2e and axe pass.

When a PR is high risk, the agent leaves the label off and says which rule made it so, and the maintainer can still add it. The maintainer can remove the label at any time before the merge.

**Aim:** between a third and two thirds of PRs merge themselves. Review by a person goes to what is hard to undo (data, auth, Rooms, deploys) or still undecided. A UI change that ships with its PR media can be looked at after the merge, and reverted if needed.

### Always first

Whatever the tier, the agent adds `automerge` only when:

1. `bun check`, `bun e2e` and the merge-ready gate passed locally, with no must-fix review findings.
2. It is not stacked (its base is `main`), and it is rebased onto the latest `origin/main`: a branch behind `main` doesn't get the label until it is rebased and its checks re-run.
3. No issue, PRD or review comment left a decision open (`ready-for-human`, a HITL slice, an unanswered question in the PR).

### High risk: never labelled by an agent

A PR is high risk if it changes any of the following. The exact paths are `GATE_CONFIG` and `HIGH_RISK_PATHS` in [`scripts/risk-tier.ts`](../../scripts/risk-tier.ts), so change them there, not here. The PR quality report shows each PR's tier, and the **`risk` check** (`.github/workflows/risk.yml`) enforces it: a high-risk PR labelled `automerge` fails it until a person approves the PR or adds `automerge-override`. The check runs the base branch's copy of the rules, read through the GitHub API, so a PR can't lower its own tier.

- **the gates themselves**: the coverage policy and baseline, the oxlint config and local plugins (`tools/oxlint/`), `knip.jsonc`, `lefthook.yml`, `turbo.json`, everything under `.claude/` (settings, hooks, skills, markdown included), the risk-tier and risk-gate scripts, `audit-ignore.json` and `.github/zizmor.yml`

- authentication or sessions (`packages/auth`, the api's account and session routers, `apps/web`'s auth middleware)
- the database schema or migrations (`packages/db`)
- the Room protocol, its limits or feature flags (`packages/room-protocol`), or how a Room or Durable Object stores state (`room-server`, `rooms-worker` storage)
- the shape of what players have saved or what is archived: browser saves and their schemas (`session-codec`, `local-store` rows), Game archives, analytics signals
- deploy and hosting config (`wrangler.*`, `Dockerfile`s, `docker-compose.yml`, `.github/workflows/`), secrets or env schemas (`packages/env`)
- security-sensitive code (CORS, origin checks, rate limits, input validation at a trust boundary)
- dependency versions beyond a minor bump, or a new runtime dependency (the script can't tell a minor bump from a major one, so this rule stays a judgement call)

It is also high risk if it:

- is larger than about **800 changed lines**, not counting tests, e2e specs and docs
- reworks the app shell or navigation shared by every page (`AppShell`, the site header, routing)

### Low risk: labelled

- tests, test helpers or e2e specs only
- docs, `CLAUDE.md`, `CONTEXT.md`, ADRs or comments only (skills live under `.claude/`, so they're high)
- tooling outside the shipped apps (`scripts/`, the format config, e2e and PR-media tooling) that `bun check` exercises, except the gates above
- a refactor with no behaviour change, covered by existing tests

### Medium risk: labelled

Anything else outside the high-risk list, including:

- **UI changes**, from tweaks to a new screen or sheet within a game or package, when they:
  - follow decisions already made in the issue or PRD
  - posted PR media (`bun pr-media`) for every visible change: before and after for a change to an existing screen
  - pass the phone e2e for the pages touched: no sideways scrolling, 44px targets, no serious axe findings, light and dark
- bug fixes of any size with a regression test
- gameplay tuning (timings, copy, bot pacing) with tests that pin the new value
- new code in one package behind its existing interfaces, such as a component, a pure module or a hook

When in doubt between medium and high, it is high.

## How it behaves

- **Label added:** auto-merge turns on (squash). The PR merges as soon as the checks are green; the branch is deleted (repo setting).
- **Label removed:** auto-merge turns off.
- **Labelled while behind:** the workflow rebases the branch onto `main` (`gh pr update-branch --rebase`) before turning auto-merge on. It tries the rebase on every label, since GitHub often can't say yet whether a PR is behind; an up-to-date branch is left as it is.
- **Labelled while it has a merge conflict:** GitHub runs no workflow for a conflicted PR, so the label does nothing at first. Resolve the conflict and push: a push to a labelled PR with auto-merge off runs the label step again and turns auto-merge on. If it still isn't on (check the PR page), remove the label and add it again.
- **Main moves ahead:** `main` requires branches to be up to date, so on every push to `main` the workflow rebases each open PR with auto-merge on (labelled, or turned on by hand) that is behind, which re-runs its checks. If the rebase conflicts, the PR stays open with a warning in the workflow run; rebase it by hand.
- **Stacked PRs** (base isn't `main`) are skipped with a warning. Label one once its blocker merges and it targets `main`.
- A failing check leaves the PR open with auto-merge still on: push a fix and it merges when green.

## Setup (once)

The workflow needs a repo secret **`AUTOMERGE_TOKEN`**: a fine-grained personal access token limited to this repository with **Contents: read and write** and **Pull requests: read and write**. A merge or branch update made with the built-in `GITHUB_TOKEN` triggers no other workflows, so `main` wouldn't deploy and updated PRs wouldn't re-run CI.

```sh
gh secret set AUTOMERGE_TOKEN   # paste the token when asked
```

Repo setting "Allow auto-merge" must be on (it is). Without the secret, labelling fails the workflow with a message pointing here.
