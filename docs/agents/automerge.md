# The `automerge` label

A PR labelled `automerge` squash-merges itself once `main`'s required checks (`check`, `e2e`) pass. `e2e` also fails when `workflow-lint` (actionlint and zizmor) has a finding. The `Automerge` workflow (`.github/workflows/automerge.yml`) does it with GitHub's own auto-merge.

## Who applies it

**The maintainer, or the coding agent when the PR is low or medium risk (below).** The agent decides when it opens the PR (`work-issue`), adds the label with `gh pr edit <n> --add-label automerge` once the PR's checks are green, and says which tier and why in the PR body:

> **Medium risk → `automerge`:** a Royalty UI change in one package, ~400 lines, PR media posted, phone e2e and axe pass.

When a PR is high risk, the agent leaves the label off and says which rule made it so, and the maintainer can still add it. The maintainer can remove the label at any time before the merge.

**Aim:** between a third and two thirds of PRs merge themselves. Review by a person goes to what is hard to undo (data, auth, Rooms, deploys) or still undecided. A UI change that ships with its PR media can be looked at after the merge, and reverted if needed.

### Always first

Whatever the tier, the agent adds `automerge` only when:

1. `bun check`, `bun e2e` and the merge-ready gate passed locally, with no must-fix review findings.
2. It is not stacked (its base is `main`), and it is rebased onto the latest `origin/main`: a branch behind `main` doesn't get the label until it is rebased and its checks re-run.
3. No issue, PRD or review comment left a decision open (`ready-for-human`, a HITL slice, an unanswered question in the PR).
4. **Every AI-review finding is fixed or filed.** Pullfrog has finished its run on the head commit (its `pullfrog` check is green), and each finding it raised (blocking or not) is either fixed in the PR or filed as an issue linked in the PR body. A clean re-review of a fix push posts no new review, only "No new issues" in that check run, so a push means waiting for the run, not for a review. #515 merged with three real findings from a review that had already landed.

### The `ai-review` check

The **`ai-review` check** (`.github/workflows/ai-review.yml`, rules in [`scripts/ai-review-gate.ts`](../../scripts/ai-review-gate.ts)) holds a PR labelled `automerge` until Pullfrog has finished a run on its head commit (its `pullfrog` check run, from the Pullfrog app, ended `success`), so auto-merge can't land code no review has seen. It reads the check run rather than PR reviews: a clean re-review posts no review, and a check run's commit is fixed when it starts. A PR without the label passes at once. A run can be cancelled or never start, so the check gives up after 20 minutes and fails, asking for a person: they review the head and add `automerge-override` (which also lifts the `risk` check), or remove `automerge`. It only waits for the review; dealing with the findings is rule 4 above. Like `risk`, it runs the base branch's copy of its script and reads the PR through the GitHub API. It holds a merge only once it is one of `main`'s required checks, a branch-protection setting the maintainer makes.

### High risk: never labelled by an agent

A PR is high risk if it changes any path below. The list comes from `GATE_CONFIG`, `GATE_SCRIPTS` and `HIGH_RISK_PATHS` in [`scripts/risk-tier.ts`](../../scripts/risk-tier.ts): change them there, then copy the list here (`scripts/risk-tier-repo.test.ts` fails until the two agree and prints the list to paste). `GATE_SCRIPTS` is every script the quality gate runs, and that test fails when a new one is missing from it. The PR quality report shows each PR's tier, and the **`risk` check** (`.github/workflows/risk.yml`) enforces it: a high-risk PR labelled `automerge` fails it until a person approves the PR or adds `automerge-override`. The check runs the base branch's copy of the rules, read through the GitHub API, so a PR can't lower its own tier.

Test files under the areas below keep their own tier; under the gates and instructions (the first bullet), every file counts, markdown included.

<!-- risk-tier:begin (generated from scripts/risk-tier.ts) -->

- **the gates themselves, and the instructions and policy agents are judged by**: every script the quality gate runs (`GATE_SCRIPTS`), `{coverage-policy,coverage-baseline,mutation-baseline,audit-ignore,doctor.config}.json`, `lint-suppression-budget.json`, `apps/server/test-bun/slow-test.ts`, `oxlint.config.ts`, `.oxfmtrc.json`, `tools/oxlint/**`, `knip.jsonc`, `lefthook.yml`, `turbo.json`, `package.json`, `tsconfig.json`, `vitest.config.ts`, `packages/config/**`, `.github/zizmor.yml`, `.claude/**`, `.agents/**`, `skills-{lock,vendored}.json`, `**/CLAUDE.md`, `AGENTS.md`, `docs/agents/**`
- **authentication or sessions**: `packages/auth/**`, `packages/api/src/routers/account.ts`, `packages/api/src/lib/**`, `apps/web/src/middleware/**`
- **database schema or migrations**: `packages/db/**`
- **Room protocol or Room state**: `packages/room-protocol/**`, `packages/room-server/**`, `apps/rooms-worker/src/{room-store,room-object,lobby-object,room-loader,event-log}.ts`
- **saves, archives or analytics**: `**/session-codec.ts`, `packages/local-store/**`, `packages/*/src/{storage,legacy-storage}.ts`, `packages/idle-rpg/src/store/**`, `**/game-archive.ts`, `apps/server/src/royalty-archive-sink.ts`, `apps/rooms-worker/src/analytics-writer.ts`, `packages/royalty/src/room-signals.ts`
- **deploy, hosting or env config**: `**/wrangler.*`, `**/Dockerfile`, `docker-compose.yml`, `.github/workflows/**`, `.github/actions/**`, `packages/env/**`, `apps/rooms-worker/src/worker-env.ts`
- **security-sensitive code**: `apps/server/src/index.ts`, `apps/rooms-worker/src/{worker,routes}.ts`
- **the app shell or routing**: `packages/game-shell/src/{app-shell,nav-header}.tsx`, `apps/*/src/router.tsx`, `apps/*/src/routes/__root.tsx`

<!-- risk-tier:end -->

The script can't see these, so the agent judges them, and they are high risk too:

- security-sensitive code outside the paths above: CORS, origin checks, rate limits, input validation at a trust boundary
- secrets, or env schemas outside the paths above
- dependency versions beyond a minor bump, or a new runtime dependency (the script can't tell a minor bump from a major one)
- a rework of the app shell or navigation shared by every page

It is also high risk if it is larger than about **800 changed lines**, not counting tests, e2e specs and docs.

### Low risk: labelled

- tests, test helpers or e2e specs only
- docs, `CONTEXT.md`, ADRs or comments only (agent instructions and policy are high: any `CLAUDE.md`, `AGENTS.md`, `docs/agents/` and skills)
- tooling outside the shipped apps (`scripts/`, e2e and PR-media tooling) that `bun check` exercises, except the gate scripts and configs above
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
