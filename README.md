English | [繁體中文](README.zh-TW.md)

# Beat

Think first, code second. Beat is a Claude Code plugin that makes you write [Gherkin](https://cucumber.io/docs/gherkin/) scenarios before touching code — then drives TDD implementation from those specs.

## The Problem

```
You: "Add user login"
Claude: *writes 400 lines, misses rate limiting, 
        tests are an afterthought, edge cases surface in PR review*
```

## With Beat

```
You: /beat:design add-user-login

Beat generates:
┌─────────────────────────────────────────────────┐
│ Feature: User Login                             │
│                                                 │
│   Scenario: Successful login with valid creds   │
│   Scenario: Invalid password shows error        │
│   Scenario: Account locked after 5 attempts     │
│   Scenario: Session expires after 30 min idle   │
│   Scenario: Login from new device sends email   │
└─────────────────────────────────────────────────┘

You: /beat:apply

Beat implements each scenario with TDD:
  ✗ Write test for "Account locked after 5 attempts"  (red)
  ✓ Implement lockout logic                            (green)
  ✓ Refactor                                           (clean)
  → Next scenario...
```

Every scenario gets a test. Every test links back to the spec. Nothing slips through.

## Install

**From the plugin marketplace:**

```shell
/install kirkchen/beat
```

**Or locally:**

```bash
claude --plugin-dir /path/to/beat
```

**On Codex:**

```bash
codex plugin marketplace add https://github.com/kirkchen/beat
```

Then in the Codex UI plugins panel, install `Beat`. See [docs/INSTALL-CODEX.md](docs/INSTALL-CODEX.md) for the full flow and the AGENTS.md snippet that replaces the SessionStart hook (Codex doesn't support hooks).

**With `npx skills add`** (any agent that reads `SKILL.md` folders):

```bash
npx skills add kirkchen/beat --skill design   # one skill
npx skills add kirkchen/beat                  # all of them
```

Each skill folder is self-contained: the schemas it reads (`references/`) and the lint scripts it runs (`scripts/`) are copied along with it. The scripts need Node 18+.

Then, in your project:

```bash
/beat:setup    # Detects your stack, creates beat/config.yaml and the agent docs
```

### Upgrading to 0.6

0.6 moves the glossary out of `beat/` to `GLOSSARY.md` at the project root and adds `CODING_STANDARDS.md`, `docs/agents/issue-tracker.md` and an `## Agent docs` block. Skills no longer read the old path. Paste [docs/migrations/0.6-project-layout.md](docs/migrations/0.6-project-layout.md) into an agent running in your project; it renames the glossary, rewrites references to the old path, writes the three agent docs from Beat's templates and checks the result with `validate-beat.mjs --layout`.

## Quick Start — 3 Commands

For most changes, this is all you need:

```bash
/beat:design fix-expired-session    # Describe the behavior change → generates Gherkin
/beat:apply                         # TDD: test → implement → next scenario
/beat:archive                       # Sync features to living docs, clean up
```

For complex changes, add `/beat:verify` before archive — it dispatches an independent agent to validate your implementation against the specs, catching gaps that the implementer's own context would miss.

Beat scales up when you need it (see [Full Pipeline](#full-pipeline)), but the simple path works for everyday fixes and small features.

## Already Have Code? Start with Distill

Most BDD tools only work for new code. Beat works backwards too — extract Gherkin from your **existing** codebase:

```bash
/beat:distill src/billing/          # Reads your code, generates feature files
```

```gherkin
@distilled @behavior @happy-path
Scenario: Monthly billing adjusts for short months
  Given a subscription billing on the 31st
  When February billing cycle runs
  Then the charge date adjusts to the 28th
```

Now you have living documentation of what your system actually does. Next time you change billing logic, Beat knows what behavior exists and what tests to write.

**This is the recommended entry point for existing projects.** Distill first, then use the full pipeline for future changes.

## Full Pipeline

```
explore ──exit──► [to-issue ──label──►] design → plan → apply ⇄ verify → archive
```

| Command | What it does | When to use |
|---------|-------------|-------------|
| `/beat:explore` | Think through ideas, no code | Unclear requirements, brainstorming |
| `/beat:to-issue` | Turn a settled exploration into a tracker issue (or an epic with sub-issues) | Handing the work to an orchestrator or to someone else later |
| `/beat:design` | Create change + generate specs | Starting any change |
| `/beat:plan` | Task breakdown + multi-role review | Complex features (5+ scenarios) |
| `/beat:apply` | TDD implementation per scenario | Every change |
| `/beat:verify` | Independent verification against specs | Before shipping complex changes |
| `/beat:archive` | Sync features + archive change | After every change |

**Pick your path by size:**

| Change size | Commands | Example |
|------------|----------|---------|
| Bug fix | `design (minimal) → apply → verify → archive` — one review role, one verify subagent | Fix off-by-one in date calc |
| Feature | `design → plan → apply → verify → archive` | Add password reset flow |
| Too big for one change | `explore` declares `too-big` → `beat/routes/<name>/` map → each node is its own change | Payment processing system |
| Needs a look first | `explore` declares `blocked` → research (agent) / prototype (storybook, human picks) / decision node → explore again | "Thread or inline replies?" |
| New screen or interaction | `explore` builds a UI proposal (2–3 mockups from your design tokens, a state matrix, sibling-page screenshots) → a person picks → `to-issue` / `design` → verify compares build screenshots with the pick | "Add a share action to the order page" |

Every change lives in `beat/changes/<name>/` with a `status.yaml` tracking where you are. `/beat:explore` ends by naming one of those paths; `/beat:verify` writes its findings to `verify.md` and `/beat:apply fix-from-verify` works through them; every skill ends with a `## Beat Handoff` block saying what to run next.

## What Beat Generates

Each change can include these artifacts (you choose which):

| Artifact | Default | Purpose |
|----------|---------|---------|
| `features/*.feature` | **Included** | Gherkin scenarios — the spec |
| `proposal.md` | Optional | Why this change exists |
| `design.md` | Optional | Technical decisions |
| `tasks.md` | Optional | Implementation plan |

For purely technical changes (refactoring, tooling, deps), you can skip Gherkin entirely and drive from `proposal.md` instead.

## What Beat Writes Into Your Project

```
<project>/
├── GLOSSARY.md                  # Layer 1 glossary (lazy, created on the first term)
├── CODING_STANDARDS.md          # Judgement rules reviewers enforce (/beat:setup)
├── CLAUDE.md or AGENTS.md       # Gets an "## Agent docs" block pointing at the three files (/beat:setup)
├── docs/
│   ├── adr/NNNN-slug.md         # Layer 2 decisions (lazy)
│   └── agents/issue-tracker.md  # Tracker, labels, dispatch label (/beat:setup; required by /beat:to-issue)
└── beat/
    ├── config.yaml              # Optional project config
    ├── ARCHITECTURE.md          # Layer 3 hub (lazy)
    ├── changes/<name>/          # One directory per change; archive/ holds finished ones
    ├── routes/<name>/           # Work too big for one change (lazy)
    └── features/<capability>/   # Living feature files, synced by archive
```

`references/project-layout.md` is the authoritative map: which skill creates each file and which are lazy.

## Living Documentation (three layers)

Beat also maintains **project-level** living docs alongside per-change artifacts. All three are lazy — created the first time they're needed, never preemptively.

| Layer | File(s) | Format | Maintained by |
|-------|---------|--------|--------------|
| **1. Glossary** | `GLOSSARY.md` (project root) | Domain vocabulary (one canonical term per concept) | `/beat:design` (4-challenge check before gherkin), `/beat:distill` (glossary check on terms recovered from code), `/beat:archive` (scan synced features for undefined terms) |
| **2. Decisions** | `docs/adr/NNNN-slug.md` | 1-3 sentence ADRs, gated by hard-to-reverse + surprising + real trade-off | `/beat:explore` (decision capture), `/beat:design` (per Key Decision), `/beat:plan` (review rejections), `/beat:apply` (implementation-forced), `/beat:distill` (decisions recovered from code), `/beat:archive` (last-mile sweep) |
| **3. Structure** | `beat/ARCHITECTURE.md` + module `README.md` | Hub diagram + module purpose/interface/deps | `/beat:design` (hub suggestion on module-level change), `/beat:apply` (prompt on public-interface change, scaffold offer on new module), `/beat:distill` (README scaffold offer), `/beat:verify` (Dimension 5, advisory) |

The three formats are specified in `references/context-format.md`, `references/adr-format.md`, and `references/architecture-format.md`. When a term stays ambiguous, design and explore call mattpocock's `grilling` and `domain-modeling` directly (they are model-invoked); `grill-with-docs` is user-invoked, so Beat only mentions it.

## Testing Architecture

Beat connects feature files to tests through lightweight text annotations — no framework, no build step, works in any language:

**In your `.feature` file:**
```gherkin
@behavior @happy-path
# @covered-by: src/billing/__tests__/date-calc.test.ts
Scenario: Monthly billing adjusts for short months
```

**In your test file:**
```typescript
// @feature: monthly-billing.feature
// @scenario: Monthly billing adjusts for short months
describe('Monthly billing', () => {
  it('adjusts for short months', () => { ... })
})
```

`/beat:verify` checks these links automatically — no scenario without a test, no test without a scenario.

Three test layers, each using your project's own frameworks:

| Layer | Tag | Example |
|-------|-----|---------|
| **E2E** | `@e2e` | Full user journey through the UI |
| **Behavior** | `@behavior` | Business logic with `@covered-by` tracing |
| **Unit** | — | Technical edge cases, no feature binding |

## Lint Tools

The checks that can be decided by reading files are scripts, not prompts. Every skill carries them under `skills/<name>/scripts/` (Node 18+, no packages):

- `validate-beat.mjs` — `status.yaml`, route `status.yaml`, `verify.md`, `beat/config.yaml`, `.feature.orig` residue; `--change <name>` for one change, `--pre-archive`, `--stale-paths`, `--handoff`, `--layout` (project layout).
- `lint-features.mjs` — `@covered-by` targets and annotations, one layer tag per scenario, user story, known tags, placeholders, README index.

Skills run them at fixed steps (design and distill before committing, apply after each scenario, verify before dispatching subagents, archive before and after the move) and fix what they list. To run them in your own CI, point at the installed plugin or copy the two files:

```bash
node skills/verify/scripts/validate-beat.mjs .          # active changes, routes, config
node skills/verify/scripts/lint-features.mjs             # all feature files
```

Project-specific tags go in `beat/config.yaml` under `lint:`. See `references/lint-tools.md`.

## Configuration

`/beat:setup` auto-detects your stack. All config is optional:

```yaml
# beat/config.yaml
language: zh-TW               # Artifact language (BCP 47)
context: |                     # Project background
  Express API, PostgreSQL, Vitest for testing
testing:
  behavior: vitest             # For @behavior scenarios
  e2e: playwright              # For @e2e scenarios
rules:
  gherkin:
    - "Max 5 scenarios per feature"
  adr:                         # Applied at every ADR trigger point
    - "Add a row to docs/adr/README.md"
```

## Companion Skills

Beat owns the state (`status.yaml`, routes, `verify.md`) and the order of phases. Two other skill sets plug into it at fixed points. Neither is required; each falls back to a simpler inline step when missing.

**[superpowers](https://github.com/obra/superpowers)** brings discipline *inside* a phase:

| Beat phase | Invokes | Without it |
|-----------|---------|-----------|
| explore | `brainstorming` — classifies the work (Spike / Bounded / Architectural), which explore maps onto its exit | Direct conversation |
| design, plan, apply, distill | `using-git-worktrees` — isolates the change | Work on the current branch |
| design | `brainstorming` before proposal / design.md | Write from the description |
| plan | `writing-plans` — produces tasks.md | Simple checklist |
| apply | `test-driven-development`; `systematic-debugging` when stuck; `subagent-driven-development` for independent tasks | Tests still required, less ceremony |
| archive | `finishing-a-development-branch` — merge / PR after the archive commit | Manual push and PR |

**[mattpocock-skills](https://github.com/mattpocock/skills)** brings tools at the *edges* of the pipeline — where Beat needs an answer before it can continue:

| Beat moment | Invokes | Without it |
|-------------|---------|-----------|
| explore / design, when a domain term is genuinely ambiguous | `grilling` + `domain-modeling` — sharpen the question, write the glossary entry and ADR (model-invoked; `grill-with-docs` is user-invoked and cannot be called from a skill) | The inline four-challenge check |
| explore exits `blocked` with a `type: research` node | `research` — unattended investigation written to a markdown file | Run the research yourself and record the result path |
| explore exits `blocked` with a `type: prototype` node and `config.yaml` has no `prototype.surface` | `prototype` — a throwaway build to settle a design question | Build it where the project keeps prototypes (Storybook, a CLI, a page) |
| archive, unattended mode | `pr` — shapes the PR body; Beat adds the "決定與影響" section on top | Project PR template |
| after archive | `retro` — turns what the change taught you into lint rules, hooks, or steering files | Edit `config.yaml` rules and CLAUDE.md by hand |

Rule of thumb: when a phase needs *more rigor* (think harder, test first, finish the branch properly), it is a superpowers skill. When a phase needs *something it cannot produce itself* (an answer, a prototype, a glossary, a lesson), it is a mattpocock skill. Beat never hands the state to either; it invokes them and takes the result back.

### Unattended mode

When a caller that nobody is watching (a script, a CI job, an orchestrator) runs a phase, it adds `--unattended` (`/beat:apply <name> --unattended`) and the skill switches to `references/unattended-mode.md`: every question takes its default (recorded in `decisions/assumed.md`), a value the caller states is never replaced, a decision that meets the ADR gate, a `config.yaml` `sensitive` situation or the brief list (it changes behaviour, an interface or schema, or drops a check) becomes a ten-line brief (`references/decision-brief.md`) and the run stops with `blocked-on: decision`, and the handoff block carries `blocked-on` / `decision` / `sensitive` / `diverging` so the caller decides whether to continue, stop for a human, or loop. The block is the whole contract: Beat does not know who called it. Archive pushes and opens a ready PR with a "決定與影響" section. The human appears at explore, at the PR, and wherever a run stops with a brief. `references/unattended-mode.md` and `references/handoff-report.md` are the authority; `docs/proposals/unattended-change-flow.md` is the original design and still describes the nonce and stage-result line that 0.10.0 removed.

## Design Principles

- **Behavior over implementation** — scenarios describe what the system does, not how
- **File system as state** — `status.yaml` + directories, no database, fully git-trackable
- **Optional is real** — ceremony scales with complexity, not one-size-fits-all
- **Framework-agnostic** — works with any language, any test framework
- **Independent verification** — `/beat:verify` uses a fresh agent to avoid confirmation bias

See [docs/DESIGN_PRINCIPLES.md](docs/DESIGN_PRINCIPLES.md) for the full philosophy.

## License

MIT
