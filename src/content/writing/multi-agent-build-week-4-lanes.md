---
title: 'Why More AI Coding Agents Do Not Automatically Move Faster: Lessons From a 46-Hour Build Week'
description: 'How 111 instruction-file edits, an 80-minute dependency redesign from nine lanes to four, strict separation between building and merging, and four Day-0 safeguards stopped parallel AI coding agents from colliding on a live Python codebase.'
publishedAt: 2026-12-10
draft: false
tags:
  - 'Multi-Agent Systems'
  - 'Python'
  - 'Software Architecture'
  - 'Production Reliability'
---

## The trap of assuming more agents means faster shipping

When you maintain a large codebase alone, the promise of running multiple AI coding agents in parallel is hard to resist. In most demos, it looks effortless because every agent starts inside an empty folder with greenfield boilerplate, no shared fixtures, no coupled test suites, and no live production workload running while branches merge.

A real repository behaves very differently. Shared helper modules, coupled test fixtures, and live deployment surfaces turn unmanaged parallelism into merge loops and silent regressions almost immediately. I learned that firsthand across nine months of building my [Agentic Job-Search & Resume Platform](/projects/agentic-job-search-platform/), a single-user Python system that began with early exploration in February 2026 and has lived in the current repository since June 12, 2026 across 3,318 total commits.

By the 46-hour checkpoint of my ongoing Build Week (December 3 at 21:40 EST through the December 5 evening audit at 19:29 EST; 44.4 hours to the last checkpoint commit and 45.8 hours to audit), the codebase had enough moving parts that sloppy coordination broke things quickly:

- **Production codebase:** 212,626 lines of Python across 423 modules, 18 packages, and 9 command-line interface (CLI) entrypoints (1,384 tracked files total).
- **Automated test suite:** 259,694 lines of Python tests across 618 test files (10,146 `def test_` functions) plus 25 JavaScript frontend test files.

Because the platform handles real job workflows, breaking production in the name of speed was off the table. The system handles employer discovery, tailored resume curation per role, and Playwright applicant tracking system (ATS) form entry behind mandatory human review gates before submission. Ambiguous questions route through a Telegram operator bot with 240-second inline Q&A replies, while CAPTCHA and 2FA prompts trigger bounded 5-to-10-minute attended live browser handoffs. It enforces zero LinkedIn scraping, zero automated LinkedIn messaging, and zero CAPTCHA bypassing, and networking records stay strictly personal knowledge for warm introductions.

Keeping 46 hours of parallel work calm and mergeable meant unlearning three very human instincts: trusting longer prose instructions to prevent collisions, launching too many parallel lanes before checking file overlap, and quick-patching broken branches myself under deadline pressure.

## Struggle 1: 111 commits of prose rules and a tangled nine-lane plan

My first instinct for nearly six months was to solve agent coordination by writing better prose. Whenever an agent touched the wrong file or stepped on another change, I added another rule to an instruction file. Between June 14 and December 3, 2026, 111 commits modified agent instruction files in this repository.

Looking back, that history taught an uncomfortable lesson: long prose instructions fade fast when multiple agents race against the same repository. Two tickets can look completely independent in an issue tracker while both depend on the same utility module, config parser, or shared test fixture. Catching those collisions in the merge queue stalls every waiting branch.

On kickoff night (December 3), I almost made the exact same mistake at a bigger scale. My first instinct was to maximize parallelism by splitting the repo into nine lanes. Stopping to inspect the actual imports saved the week:

1. **21:40 EST (initial 9-lane draft):** The first ownership layout split 1,163 tracked kickoff files across 9 lanes using 571 path rules. Checking cross-file imports revealed dense coupling across adjacent subsystems and shared test helpers, which meant nine parallel builders would have collided repeatedly from the first hour.
2. **22:04 EST (written role contract):** Before anyone touched application code, we separated orchestration, independent testing, code review, and merge gating from implementation in Build Week Contract Draft 5. Antigravity took the host Lead Conductor and its specialized test, review, grading, and merge-gate cells, while Claude Code took the isolated containerized build lanes plus host Verification and Live Ops.
3. **23:01 EST (collapsing to 4 disjoint lanes):** Combining a full git file inventory with Python abstract syntax tree (AST) test-import analysis showed which production modules and test suites genuinely moved together. Collapsing 9 tangled lanes into 4 cohesive, disjoint build lanes (`L1` through `L4`) plus an explicit shared/ops bucket produced 557 path rules covering all 1,163 tracked kickoff files with zero unmapped files.

Spending 80 minutes shrinking from nine lanes down to four felt slow at 10:30 PM on kickoff night, yet it solved the root problem. Each lane owned a complete vertical slice from source modules down to its unit tests, and every builder edited files strictly inside its assigned paths. At commit time, a commit-message admission hook validated `Fix-class:` trailers and warned if vendor-specific literals entered generic source modules.

Once file boundaries stopped overlapping, merges flowed cleanly across all four lanes:

| Lane                     | Subsystem scope                                            | Merges landed (46h) |
| ------------------------ | ---------------------------------------------------------- | ------------------- |
| **Lane 1 (`L1`)**        | Infra & Alerts (infrastructure, alerts, and evidence)      | 52                  |
| **Lane 2 (`L2`)**        | Answers & Bot (answer memory and operator bot)             | 26                  |
| **Lane 3 (`L3`)**        | Portal Tools & Apply (portal tools and application runner) | 36                  |
| **Lane 4 (`L4`)**        | Onboarding (onboarding workflows)                          | 10                  |
| **Shared / Ops + Setup** | Unowned shared files and bounded live-ops setup            | 5                   |
| **Total**                | All Build Week merges                                      | **129**             |

The clearest proof that those 80 minutes paid off showed up on day two. Across the final 21 merges after the midday checkpoint, 21 out of 21 touched files owned by a single lane with zero cross-lane overlap. Whenever a bug crossed a lane boundary, it split into explicit follow-up tickets per lane so no agent silently edited files belonging to another container.

## Struggle 2: Fighting the urge to quick-patch broken branches under pressure

Clean file ownership still falls apart if an agent grades its own work or if the coordinator bends the rules when a deadline looms. The second hardest lesson of the week was fighting my own impatience.

When a lane branch fails the 10,146-test merge gate or a protected-test hash check over a two-line assertion bug, every instinct says to fix it quickly on `main` and keep moving. Giving in to that shortcut damages an isolated multi-agent workflow in three predictable ways:

1. **Ownership drift:** Once the host merge gate edits a file owned by `L2` or `L3`, the running container for that lane keeps working from stale state, and its next branch conflicts with `main`.
2. **Context pollution:** Debugging a lane-specific failure pulls subsystem minutiae into the merge coordinator's context window and degrades later diff checks.
3. **Queue starvation:** While the merge gate spends fifteen minutes chasing one broken branch, clean branches from the other three lanes sit blocked behind it.

The fix was a plain boundary codified in Contract Draft 5: separate who builds from who approves, with zero exceptions. Every responsibility split cleanly between Antigravity on the host and Claude Code in containers and host operations.

### Antigravity on the host (5 specialized cells)

| Cell                                  | Contract responsibility                                                                                                                                        | Hard restriction                                                                                     |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Lead Conductor**                    | Owns the written contract, interface freeze, slice briefs, scheduling, and owner updates (rotated cleanly on handover)                                         | Never writes product code                                                                            |
| **Test Cell (`test-writer`)**         | Writes hashed acceptance tests and held-back tests before builders start                                                                                       | Never builds a slice it wrote tests for                                                              |
| **Review Cell (`code-reviewer`)**     | Runs clean-context independent code review of every lane branch diff against the brief and coding standards                                                    | Never reviews code it helped write                                                                   |
| **Merge & Release Gate (Integrator)** | Sole writer to `main`; runs ownership checks, protected-test hash checks, and 10,146 local tests; merges clean branches, cuts releases, and executes rollbacks | Strictly banned from fixing failing lane code itself; failed checks always return to the owning lane |
| **Graders**                           | Score recorded live production runs against fixed criteria                                                                                                     | Never touch production or grade their own fixes                                                      |

### Claude Code in hardened Docker containers and on the host (3 cells)

| Cell                                     | Runtime and scope                                                                                                                                                                                                                      | Hard restriction                                                                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **4 Build Lanes (`L1` to `L4`)**         | Non-root Ubuntu Docker containers (~2.50 GB image, ~901 MB pre-warmed `uv` cache), egress-isolated from the host, LAN, and tailnet; each container runs 1 builder (or 1 lead plus 1 to 2 bounded sub-agents) on isolated lane branches | Never pushes to `main`, edits protected tests, or touches production                                                                                                       |
| **Verification Cell (host)**             | Runs held-back tests and confirms live releases                                                                                                                                                                                        | Never builds slices and never accepts a builder's own pass report                                                                                                          |
| **Live Ops / Production Support (host)** | Monitors live runs, mitigates incidents, files `incident` and lane-tagged bug tickets with scrubbed diagnostics, and fixes shared/unowned files on separate branches                                                                   | Never commits directly to `main` or edits lane-owned files; emergency hotfix unlocks only if live applications stop completely and Integrator heartbeat exceeds 90 minutes |

Containerizing the four Claude Code build lanes removed two recurring headaches at once. Baking the Claude Code CLI, `uv`, and a ~901 MB pre-warmed dependency cache into a ~2.50 GB non-root Ubuntu image let lane tests run fast in isolation without fighting over host virtual environments. Network egress isolation kept lane builders away from the host, LAN, tailnet, `main`, and live credentials.

Rejecting every failing branch with exact test output and bouncing it back to its lane owner felt strict in the moment, yet it kept merge throughput predictable and prevented a single bad branch from stalling three clean ones.

Host Verification and Live Ops sat behind an equivalent boundary. Verification ran held-back tests written before implementation began and confirmed live releases independently. When live telemetry caught an issue, Live Ops collected scrubbed diagnostics, filed a lane-tagged bug ticket, or patched shared/unowned files on a separate branch for normal merge gating. One explicit numeric escape hatch covered genuine outages: host Live Ops could apply a direct hotfix only if live applications stopped completely and the Integrator heartbeat exceeded 90 minutes. Putting a hard clock on that exception removed late-night guesswork about when to break glass.

## Struggle 3: Keeping a live server safe when unit tests miss real-world failures

Passing 10,146 local tests feels reassuring, yet live employer portals, scheduled jobs, and third-party APIs still fail in ways unit suites cannot fully model. Shipping 129 merges across 46 hours to a live server meant assuming something would eventually break in production and putting four safeguards in place before the first branch landed.

### Read-only live server

Adopted on November 19, 2026, a strict two-machine boundary keeps code edits completely off production. Development runs on the workstation, where the Merge & Release Gate tests, merges to `main`, and cuts immutable release tags (365 local release tags recorded at the December 5 evening refresh). The live Linux server checks out a detached, read-only release tag backed by a pre-tool hook that blocks tracked code edits and history-changing git commands. Late-night troubleshooting on the live machine can never leave untracked hot-patch drift behind.

### Staged feature flags

Every risky behavior change ships turned off first (or in silent observation mode at 0% live exposure). Merging a branch to `main` and deploying a release tag activates zero new production behavior until the release lands cleanly. Flags step up in bounded increments spaced at least 5 application runs apart so live telemetry gathers enough samples to catch anomalies before wider exposure.

### Five-minute live health checks

Four automated detectors poll live runtime state every 5 minutes:

- **Post-release canary check:** Evaluates the first 2 live attempts immediately after each release rollout.
- **48-hour throughput guard:** Triggers a 2-day volume drop alert if application volume falls below the rolling baseline.
- **Unclassified-outcome detector:** Flags browser or portal states outside known result categories.
- **Scheduled-job watchdog:** Checks all 18 scheduled jobs for overdue execution windows.

### One-shot auto-rollback

When a release trips a rollback condition, the rollback guard reverts once to the prior known-good tag, consumes the trigger, and never re-arms automatically. If a second failure happens after rollback, rollout halts and hands off to the operator so automation cannot bounce endlessly between broken releases overnight.

## What the 46-hour checkpoint actually looked like

By the evening of December 5, those structural guardrails had carried the sprint through 469 commits on `main` (129 merges and 340 non-merge commits across Dec 3 night: 12, Dec 4: 334, Dec 5 evening: 123), 105 closed GitHub issues (113 created since Dec 3 and 112 distinct issues referenced in commits), and Release 49 as the first zero-failure full baseline of the week.

Even then, the sprint was still open. I paused live releases overnight while 6 remaining milestone gate issues awaited elapsed time windows, live sample counts, and owner sign-off. Final closeout numbers will follow once those remaining gates finish.

Zooming out across the repository's six-month history shows how gradually this workflow took shape: 34 commits in June, 6 in July, 9 in August, 280 in September, 920 in October, 1,450 in November, and 619 in December through the December 5 evening checkpoint (3,318 commits total, including 257 merge commits).

Across that span, 3,125 commits carry agent `Signed-off-by` trailers (earliest signed commit on September 21, 2026; 34 commits carry multiple sign-offs, 3 come from experimental harnesses, and 193 early commits are unsigned). Distinct commits by coding-agent harness split across three tools:

- **Codex:** 1,356 commits
- **Claude Code:** 919 commits
- **Antigravity (Gemini):** 852 commits

Outside Build Week, a role-pinned model tier strategy (adopted November 21 to 24, 2026) keeps session cost matched to failure risk: a lightweight fast tier handles bounded routine edits and batch searches, a mid-tier workhorse handles research, test writing, builds, and verification, and a frontier tier handles architecture, diagnosis, code review, design review, and the Build Week Lead Conductor and Integrator roles.

Future writeups in this series will walk through the remaining platform patterns that held up under production load:

- **AST architecture directed acyclic graph (DAG) gates:** Enforcing 18 packages across 4 downward layers, Tarjan strongly connected components (SCC) cycle detection, zero `src/`-to-`scripts/` imports, and 4 permitted SQLite connection owners on every test run.
- **Manifest-driven cross-harness config sync:** Syncing 8 rule modules, 10 subagent definitions, and 15 shared skills across Claude Code, Codex, and Antigravity from one repository.
- **Hybrid browser agents:** Pairing deterministic ATS prefillers with ARIA accessibility snapshots and bounded attended human handoffs for CAPTCHA and 2FA.
- **Process-isolated secret daemons:** Keeping model API keys, read-only email OAuth tokens, and bot credentials outside the web container and browser worker behind Unix domain sockets.

Parallel AI coding agents stopped feeling chaotic the moment I stopped trying to manage them with longer prompts and started treating the workflow like a real engineering contract: map disjoint file ownership before anyone codes, separate building from merge authority even when you feel rushed, and protect live production behind a read-only server, staged feature flags, 5-minute health checks, and one-shot rollback.
