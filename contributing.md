# Contributing

Choose the path that fits what you want to contribute.

- **Report a bug or suggest an improvement.** For a bug, share the page or bar style, what you did, and what you expected. For an idea, explain what you’d change and who it would help. [Open the issue forms](https://github.com/tennitech/the-bar-generator/issues/new/choose)
- **Make a change.** Start with [local setup](README.md#quick-start), then follow [the pull request steps](#submit-a-change). Small fixes can go straight to a pull request. If you lack write access, use a fork. [GitHub guide to contributing from a fork](https://docs.github.com/en/get-started/exploring-projects-on-github/contributing-to-a-project)

If you use a coding agent, start with the issue link or a short description of
what you want to change. For example, “Fix this issue and give me a preview.”
The agent reads the repo instructions, sets up its own branch and worktree, and
shares a preview for site changes. Several related tasks can share the same chat.

## When to open an issue

Open an issue when work needs to be tracked before or beyond a PR. Examples
include bugs that need investigation, features that need a decision, backlog
items, and work that spans several PRs. Use the same criteria for reports from
users and developers.

Go straight to a PR when the change is clear, work can start now, and one PR
can finish it. Describe the problem, the change, and how you tested it.

Reuse an existing issue when it covers the work. Use `Closes #123` for a full
fix. For a partial fix, use `Refs #123` and describe what remains.

## Run the project

Use Node.js 22 and Python 3. No build step is required.

Read [the mandatory brand policy](references/brand_policy.md) before every change,
then its routed full official source pages. Maintain
`references/brand_review.json` with review decisions, source IDs, evidence and the
current changed-file fingerprint. `npm run check:brand -- --print-fingerprint`
prints the value to record. `npm test` runs this guard before Jest; missing/stale
reviews or incomplete source records fail the existing required CI job. The
guard does not replace human visual/scientific review or institutional approval.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test -- --runInBand
python3 scripts/test_server.py --port 8000
```

Open http://127.0.0.1:8000/. Check for an existing server before starting another one.

## Submit a change

1. Read [AGENTS.md](AGENTS.md) for the stack, naming, accessibility, and brand rules. These rules apply to all contributors and AI services, even when a tool does not automatically load the file.
2. Fork the repo if you do not have write access. Work on a branch, not `main`.
3. Keep the change focused. Preserve the text filter and official logo geometry.
4. Run the tests. For site changes, start the [local preview](README.md#local-preview-for-site-changes) before browser validation and leave the verified URL running for handoff. For UI changes, follow [responsive review and handoff](#responsive-review-and-handoff) and check keyboard access. Check affected exports.
5. Open a pull request into `main`. State the problem, the change, and the checks you ran. Include images for visible changes.
6. Update `references/project_status.md` for material changes, architecture decisions, and known issues. Do not edit the historical project proposal.

The fast Unit tests check is the only required automated check. It runs only on ready pull requests targeting main. Use a draft pull request while work is in progress; marking it ready starts the check. New pushes to that ready pull request replace older runs. There is no duplicate test run after merge. Contributors and reviewers perform the relevant UI, keyboard, accessibility, motion, and export checks. Optional browser and motion scripts are available in [README.md](README.md); run them locally when useful. They do not run in CI and are not merge requirements.

## Responsive review and handoff

1. Before editing a shared control or layout, identify the routes and layouts
   it serves. Treat a requested replacement as applying wherever that control
   appears unless the request limits its scope. If you plan to keep a different
   variant on wide or compact screens, state that before asking the user to
   approve the preview. Resolve any scope mismatch before merging.
2. Check what actually renders in the browser at compact and wide widths and
   on both sides of any affected breakpoint. For a reported mismatch, use the
   user's route, viewport width, and viewing surface when available. If the
   change replaces a variant, verify the replacement is visible and the old
   variant is absent in each affected layout. Record the route, width, and
   observed result in the PR. When a check can distinguish the variants
   reliably, add it to the relevant browser smoke test.
3. Give the user the exact preview URL and what to expect at their width.
   Approval of one layout covers that layout. If the release intentionally
   differs across layouts, show or describe those differences before requesting
   release approval.

## Parallel work

Each active thread owns one branch and one worktree for its PR. The thread can
handle several tasks or issues there. Each independent thread starts in a fresh
worktree. This keeps two chats from writing into the same checkout.

Before the first edit, verify the folder, branch, working changes and linked worktrees.
Repeat after a resume, checkout change or handoff.

```sh
git status --short --branch
git worktree list --porcelain
```

For new independent work, use freshly fetched main by default. A branch or
revision explicitly chosen by the user takes priority.

```sh
git fetch origin main
git rev-parse origin/main
```

Create the new branch and worktree from that `origin/main` revision. Use the
client's worktree tool when available. Other clients can use standard Git worktrees.
If the client already created a worktree, verify its base before edits.
Preserve existing changes and report fetch failures.

Continue existing work on its branch. Honor an explicitly requested base and
explain dependencies on unmerged work. Do not write to another active thread's checkout.

Record a short ownership note in the branch description. For example, on
branch `fix/mobile-menu`:

```sh
git config --local branch.fix/mobile-menu.description \
  "Owner=Menu fix chat | Scope=Menu PR | State=working"
```

Use a thread ID when the client exposes it. Read existing notes before taking over a branch.

```sh
git config --local --get-regexp '^branch\..*\.description$'
```

No matches means no notes exist. Notes stay local to the clone and its linked
worktrees. They do not detect live writers or lock a checkout. A handoff must
establish that the previous writer has stopped. Update the note when handing off
or waiting for user testing. Use the PR for published scope and validation evidence.

Use a separate preview port for each worktree. `python3 scripts/test_server.py --port 0`
lets the OS choose a free port and prints the URL. Include the branch and URL
when handing work to a user. Run tests against that URL.

Before integration, fetch main and review related PRs and any merge in progress.
Let that merge finish, then update and validate your branch against the new main.
Resolve conflicts by checking both tasks' intended behavior. Stop if the shared
behavior needs a decision. GitHub's required checks still apply to the final revision.

Worktree and branch deletion follow AGENTS.md and require explicit authorization.
See [Git worktrees](https://git-scm.com/docs/git-worktree) and
[branch descriptions](https://git-scm.com/docs/git-branch#Documentation/git-branch.txt---edit-description).

## Merge and verify the release

1. Link related issues in the PR. Use `Closes #123` for each issue this PR fully resolves. Reference partial work as `Refs #123` and record what remains open. GitHub closes linked issues when the PR merges into the default branch. [GitHub issue linking](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue)
2. For changes to the running site, generated bars, or exports, hand off the tested preview and record the user's acceptance and the revision they tested. For documentation and internal tooling, run the checks relevant to the change. Apply the [release handoff rules](AGENTS.md#release-handoff) for conversational sign-off and merge authorization.
3. Mark the PR ready once it meets the handoff requirements. Confirm conversations are resolved and verify that **Unit tests** succeeded for the latest revision against current `main`. If the PR changes, check the new revision. Once authorized, squash-merge the verified revision by default and preserve the final `AI-Assistance` trailers. Keep the feature branch.
4. Confirm the PR merged and verify that GitHub closed the fully resolved issues. If an expected closure is missing, verify the issue's scope and close it as completed with the PR link when authorized. Leave partial issues open with their remaining work visible in the PR.
5. For site changes, confirm the GitHub Pages deployment contains the merged commit, then smoke-test the affected public route or interaction. Repeat the applicable [responsive checks](#responsive-review-and-handoff) on the same route the user reviewed when it is available publicly. When a preview closes, give the matching verified live URL in the handoff. If the user still sees the old UI, check the tab's URL, viewport, and loaded revision or asset versions before attributing it to cache. Compare the same route and layout on the published site. If deployment or the live check fails, report the failure and keep it visible in the release handoff. Stop the preview you started after confirming the merge. For releases that affect the Brand Hub, follow the [RPI Brand Hub release guide](references/frontify_integration.md) and verify the embedded page.
6. In the final reply, summarize what changed and which checks passed. Link the PR and give its status. Include the merged commit and verified live URL when applicable. Link each related issue by number and say which closed, which remain open, and what remains to be done. Report any deployment or issue status still awaiting verification. Use [one status indicator](AGENTS.md#release-handoff) for the requested outcome.

## Prepare the complete release package

Before requesting publication or release approval, list the destination repository,
code changes, required project-status update, review images and other new files as
one package. Confirm that images contain only project UI and permitted content.
Request any missing publication permission for that complete package up front.
A project checklist documents the intended scope; it does not grant permission or
replace a required approval. If a step is blocked, report its exact file/action
and wait for the applicable approval rather than omitting required documentation.

Before committing transferred files, compare their Git blob/tree hashes with the
locally tested candidate. Resolve any mismatch before opening the PR. Coordinate
concurrent releases so additive documentation and cache-key changes survive.

## License and assets

Submit original work or work that you have permission to contribute under the project's MIT license. Retain third-party license notices. Do not add assets without a source and permission record. See [asset licensing notes](references/asset_licensing.md).

## Reviews and maintenance

Today, the project owner can merge a pull request after checks pass without a second reviewer. Other contributors can propose changes; access to a public repo does not grant push access. See [maintenance and handoff](references/maintenance_handoff.md) for the December transition.

## Branch and commit names

Use a separate branch for each new feature or change. Related fixes stay on that feature branch. When switching features, state the saved branch for any feature still in progress or awaiting user test confirmation. Start from the latest `main`:

```sh
git fetch origin main
git worktree add -b fix/mobile-menu-focus ../bar-mobile-menu-focus origin/main
```

Use `<type>/<short-description>` with lowercase words and hyphens:

| Type | Use | Example |
| --- | --- | --- |
| `feat` | New behavior | `feat/new-bar-control` |
| `fix` | Bug repair | `fix/mobile-menu-focus` |
| `docs` | Documentation | `docs/local-setup` |
| `refactor` | Restructuring without a behavior change | `refactor/export-snapshots` |
| `test` | Test coverage | `test/svg-export` |
| `chore` | Dependencies or repository upkeep | `chore/update-playwright` |

Use this convention for both human and AI-assisted work. Do not add tool, provider, model, or personal prefixes. An existing issue number may follow the type, for example `fix/123-mobile-menu-focus`; do not invent an issue number. Use lowercase words and hyphens, keep names short, and avoid spaces, `testing`, and permanent `dev` branches. Existing branch names are historical and need no rename. Retain branches after merge unless the user explicitly requests deletion. Before deleting, report fresh ahead/behind counts, merge status, unmerged work, open pull requests, and unsaved changes.

Use a direct commit message. Prefer `fix: restore mobile menu focus` or `docs: explain local setup`. Use the same form for the pull request title. This is a writing convention; no commit-message tool is required.

Prefer squash merge for routine changes. A merge commit is suitable when the commit history is useful to retain. Update an existing pull request on its branch rather than opening duplicates.

## AI contribution tracking

Before starting an AI-assisted task, use [AI tool setup](references/agent_tool_setup.md)
to check how your client loads AGENTS.md. The repository includes compatibility
adapters; other clients use the canonical file natively or need explicit context.
Check the actual loaded files rather than relying only on the assistant's claim.

For AI-assisted changes in any service, capture exposed model and configuration labels at the start and when they change. Add one PR entry per contributor and configuration with its roles grouped together. Keep independent reviewers and model or material settings changes separate. Record thinking mode and reasoning effort independently. Summarize unavailable fields once and use `none` for work with no AI assistance. Never guess a model from a product name or retrospectively label old work without evidence.

Preserve these records in `AI-Assistance` commit trailers, including in the final squash or merge commit. Record task scope, checks, reviewer findings, human rework and user acceptance in the PR so later comparisons have context. See [the record format, merge checklist and research sources](references/ai_contribution_records.md). This is a project convention, not a universal AI attribution standard.

## Review checks

Explain the behavior before and after the change and provide test evidence. Keep pull requests small enough to review. Add a regression test for a behavior repair when it gives useful coverage. Do not add tests that only repeat the implementation.

For a new dependency, explain why it is needed, retain its license, lock its version, and check runtime and maintenance costs. Keep the production stack in AGENTS.md. For new bar logic, record the meaning and scientific assumptions in references/bar_science_notes.md.

Changes to workflows must retain public-repo guards, standard runners, read-only permissions, time limits, and no cache or artifact storage unless the owner first approves a cost review. Do not use pull_request_target to execute contributor code or put secrets in tests. First-time fork contributors may need a maintainer to approve the workflow run; ask in the pull request if it has not started.

## Brand review

Use the dated source record and checklist in [RPI brand guidelines](references/rpi_brand_guidelines.md). Follow the solid-bar qualification for minimum logo size, the two student-club approval routes, and the distinction between free font use and redistribution rights. Include source and permission records for brand-related changes. Do not treat existing gradient or artwork options as evidence of approval.
