# config.yaml Schema

Single source of truth for the `beat/config.yaml` format.

**Every skill that creates artifacts MUST read this config (if it exists) and apply it.**

## Full Schema

```yaml
language: zh-TW                      # optional, BCP 47 tag (e.g. en, zh-TW, ja)

context: |                           # optional, string (max 50KB)
  [Project context injected into all artifact generation]

testing:                             # optional, map
  required: true                     # optional, boolean (default: true)
  behavior: vitest                   # optional, string — framework for @behavior scenarios
  e2e: playwright                    # optional, string — framework for @e2e scenarios

prototype:                           # optional, map
  surface: storybook                 # optional, string — where prototypes are built (storybook, cli, html, ...)
  command: pnpm storybook            # optional, string — how to run the surface for a human to look at

ui:                                  # optional, map — read by the UI proposal steps (references/ui-proposal.md)
  design_system: packages/ui/tokens.css  # optional, string — where the design tokens and component classes are (paths, or a Storybook URL)
  screenshots: ci-artifact:ui-screenshots  # optional, string — where screenshots of the build are kept: a repo path or "ci-artifact:<name>"

preset_upgrade:                      # optional, map — thresholds that turn a minimal/technical change into standard
  files: 3                           # optional, integer (default 3) — source files touched, tests excluded
  lines: 200                         # optional, integer (default 200) — net lines added, tests excluded
  modules: 1                         # optional, integer (default 1) — top-level modules touched

sensitive:                           # optional, map — what a human wants to see before implementation (unattended mode)
  situations:                        # optional, array of strings — one-line descriptions, judged like the ADR gate
    - 改到費用計算、預算門檻，或任何會變成帳單數字的邏輯
    - 改到誰可以派工、核准，或代表別人執行的判定
    - 改到對外契約：label 語意、webhook payload、API 回應格式
  paths:                             # optional, array of globs — any touch counts, no judgement
    - packages/domain/src/schema.ts

lint:                                # optional, map — read by scripts/lint-features.mjs
  tags: [@k8s]                       # optional, extra tags accepted besides the core set
  layer_tags: [@manual-smoke]        # optional, extra tags that count as a testing layer
  pending_tag: "@pending"            # optional, tag that exempts a @behavior scenario from @covered-by

rules:                               # optional, map
  proposal:                          # optional, array of strings
    - [Rule applied when creating proposals]
  gherkin:                           # optional, array of strings
    - [Rule applied when creating feature files]
  design:                            # optional, array of strings
    - [Rule applied when creating design docs]
  tasks:                             # optional, array of strings
    - [Rule applied when creating task lists]
  adr:                               # optional, array of strings
    - [Rule applied when writing an ADR under docs/adr/]
```

## Fields

### `language`

BCP 47 language tag controlling the output language of **all** artifacts. Common values: `en`, `zh-TW`, `zh-CN`, `ja`. When set, all skills produce artifacts (proposals, features, designs, tasks) in this language. Gherkin keywords follow the language's Cucumber translation when available.

If not set, skills default to English.

### `context`

Free-form project background injected into **every** artifact generation prompt. Typical contents: tech stack, testing framework, language preferences, architectural constraints.

**Hard limit: 50KB.** If exceeded, warn and ignore.

### `testing`

Controls how `/beat:apply` and `/beat:verify` handle automated tests. The entire field is optional — if omitted, skills default to requiring tests (existing behavior).

**`testing.required`** (boolean, default: `true`): When `false`, `/beat:apply` does not enforce TDD cycles and `/beat:verify` skips test existence checks in Dimension 1. Implementation code is still written; only the test mandate is relaxed.

**`testing.behavior`** (string, optional): The test framework for `@behavior` scenarios (e.g. `vitest`, `jest`, `pytest`, `go test`). If omitted, `/beat:apply` auto-detects from the codebase. These are unit/integration tests that don't need a running app.

**`testing.e2e`** (string, optional): The BDD runner and/or test framework for `@e2e` scenarios (e.g. `cucumber-js + playwright`, `behave + requests`, `godog`, `Cucumber-JVM + Selenium`). If omitted, `/beat:apply` auto-detects from the codebase. The value depends on project type: web apps use BDD runner + browser automation, API servers use BDD runner + HTTP client, CLI tools use BDD runner + process execution. Library projects typically omit this field.

Skills that consume `testing`:
- `/beat:apply` — checks `testing.required`, `testing.behavior`, and `testing.e2e` before TDD cycles
- `/beat:verify` — checks `testing.required` to decide whether Dimension 1 includes test existence checks
- `/beat:setup` — asks users about testing preferences and writes this field

**Backward compatibility:** If the legacy `testing.framework` field is present (instead of `testing.behavior`), treat it as `testing.behavior` (the old field was used for unit/behavior tests).

### `prototype`

Tells `/beat:explore` where a prototype node is built when exploration ends in `blocked` with a node of `type: prototype` (see `references/route-schema.md`). `surface` names the medium — `storybook` for UI states, `cli` for command-line behaviour, `html` for a single throwaway page. `command` is what a human runs to look at it. When absent, explore falls back to `mattpocock-skills:prototype` if installed, otherwise asks the user where the prototype should live.

### `ui`

Read by the steps in `references/ui-proposal.md`. Both keys are optional.

**`ui.design_system`**: where the project's design tokens and component classes live, as one or more paths, or the URL of a Storybook the agent can read. `/beat:explore` builds UI proposal mockups from it, so they render the way the product would. When absent, explore finds them in the codebase and names the paths it used in the proposal.

**`ui.screenshots`**: where screenshots of the implemented screens are kept. A repository path (`docs/screenshots/`), or `ci-artifact:<name>` when the project's CI uploads them as an artifact. `/beat:plan` writes a task that produces them there, `/beat:verify` (Dimension 6) reads them, `/beat:archive` links them in the PR body. When absent, they go under `beat/changes/<name>/screenshots/` and travel with the change into the archive.

### `preset_upgrade`

Thresholds `/beat:apply` checks after each task on a `minimal` or `technical` change. When the accumulated diff (tests excluded) exceeds any threshold, apply upgrades `preset` to `standard`, records `preset_upgrade` in status.yaml (see `references/status-schema.md`), and continues — the next `/beat:verify` runs at standard strength. Defaults when absent: `files: 3`, `lines: 200`, `modules: 1`. A module is a top-level directory under `src/`, `packages/`, `apps/`, or the repo root for single-module projects.

### `sensitive`

Read in every mode (`references/unattended-mode.md` "Sensitivity"). Names the changes a human wants to look at after `/beat:plan` and before `/beat:apply`. Beat reports the verdict; stopping on a yes is the caller's decision.

**`situations`** is the primary mechanism: one-line descriptions of what makes a change sensitive, written in the same register as the ADR three-condition gate. `/beat:design` reads each Key Decision and every path the design names against the list; `/beat:apply` reads the diff against it. The judgement is the agent's, the same way the ADR gate is, so the list can be generous: a missed match still meets the PR review, a false match costs one ten-line brief.

**`paths`** is the backstop: globs that count as sensitive on any touch, no judgement. Keep it to the few files where "whatever changed, look at it" is literally true.

Either list may be empty or absent. The result is the `sensitive: yes|no` field of the handoff block (`references/handoff-report.md`). `/retro` adds a line to `situations` when a change should have stopped and did not.

### `lint`

Project-specific vocabulary for `scripts/lint-features.mjs` (see `references/lint-tools.md`). The core tags (`@e2e`, `@behavior`, `@happy-path`, `@error-handling`, `@edge-case`, `@distilled`, `@wip`) are always accepted; anything else must be listed in `tags` or the linter warns. `layer_tags` names tags that satisfy the one-layer-tag rule for scenarios that are verified some other way (manual smoke, for example). `pending_tag` marks a `@behavior` scenario whose test is deliberately not written yet.

### `rules`

Per-artifact rules applied **additively** to skill instructions. Keys must match artifact IDs: `proposal`, `gherkin`, `design`, `tasks`, `adr`. Unknown keys are ignored with a warning.

Rules are constraints, not templates — they tell the agent what to enforce, not how to structure the output.

**`rules.adr`** applies wherever a skill writes an ADR — all six trigger points listed in `references/adr-format.md` (`/beat:explore`, `/beat:design`, `/beat:plan`, `/beat:apply`, `/beat:distill`, `/beat:archive`), not only the skills that create spec artifacts. Typical entries: required front matter fields, an index file to update, a naming convention. For the ADR *skeleton* itself, put a `docs/adr/TEMPLATE.md` in the project — skills use it in place of Beat's built-in template (see `references/adr-format.md`).

## How Skills Consume Config

Insert this step **before creating any artifact**:

1. Check if `beat/config.yaml` exists
2. If yes, read and parse it
3. Use `language` (if present) as the output language for the artifact
4. Inject `context` (if present) as project background when generating the artifact
5. Apply matching `rules` (if present) as additional constraints for the artifact being created
6. Check `testing` (if present) to determine test requirements for apply/verify
7. If config doesn't exist, proceed normally — config is always optional

"Any artifact" includes living documentation, not just the change's own spec files: an ADR written at a trigger point, a glossary term added to `GLOSSARY.md`, a module README. Every skill that can write one of these reads the config first — including `/beat:explore`, which writes spec artifacts only when the user asks but can capture an ADR at any time.

## Examples

### Minimal config
```yaml
language: zh-TW
```

### Context only
```yaml
context: |
  TypeScript monorepo using Vitest for testing.
```

### No-test project
```yaml
language: zh-TW

testing:
  required: false
```

### Full config
```yaml
language: zh-TW

context: |
  Tech stack: TypeScript, React, PostgreSQL
  Architecture: Feature-sliced design

testing:
  behavior: vitest
  e2e: cucumber-js + playwright

rules:
  proposal:
    - Include rollback plan
    - Identify affected microservices
  gherkin:
    - Each scenario must be independently executable
    - Use data tables for parameterized examples
  design:
    - Include sequence diagrams for async flows
    - Reference existing modules by file path
  tasks:
    - Each task should map to exactly one scenario
    - Estimate complexity as S/M/L
  adr:
    - Add a row to docs/adr/README.md index for every new ADR
    - Front matter must include `deciders`
```

## Rules

1. **Config is always optional** — skills must work without it
2. **Never write to config** — only `/beat:setup` creates it, users edit it manually
3. **Context is injected, not stored** — don't copy context into artifacts, use it to inform generation
4. **Rules are additive** — they supplement skill instructions, never override them
5. **Fail gracefully** — if config is malformed, warn and proceed without it
6. **Testing defaults to required** — if `testing` is absent, skills behave as if `testing.required: true`
