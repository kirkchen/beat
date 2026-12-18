# UI Proposal

What Beat does when a change adds something a user will see for the first time. A person picks the screen before anyone builds it, and every later phase checks the build against that pick. The proposal is a `prototype` node (`references/route-schema.md`) with a fixed result format, so it needs no new state: the node is done when a human has written the approved variant into its result file, and `/beat:to-issue` will not open a ready issue until then.

Why it exists: an agent left to choose layout and interaction on its own produces screens that each look reasonable and do not match their sibling pages, and checks for overflow, touch targets and keyboard access do not catch that. What catches it is a person seeing the screen before it is built, choosing between more than one version, and a screenshot of the build placed next to the version they chose.

## When it applies

A UI proposal is required when the change does at least one of:

- adds a user-visible section, or moves one to another place on the page;
- adds a page or changes how a page is structured (navigation, tabs, panels, the order of the main regions);
- introduces an interaction the product does not have yet (a share flow, drag to reorder, a new kind of dialog, inline editing where there was none).

It does not apply when the change only edits copy, or reuses an existing pattern where the project's UI rules (`CODING_STANDARDS.md`, a design-system doc) already say how it looks. Say which rule or existing page it copies, in one line, naming something a later phase can open (a section of `CODING_STANDARDS.md` or the design-system doc, or the source file of the page it copies); that line is what `/beat:to-issue` and `/beat:design` read. A new interaction is never exempt this way: no existing page has it.

## What the proposal contains

The result file and everything it points at live in one directory, `docs/prototypes/YYYY-MM-DD-<slug>/` (a record: `references/project-layout.md`). The node's `result` is that directory's `README.md`.

```
docs/prototypes/YYYY-MM-DD-<slug>/
├── README.md            # the result file: format below
├── reference/           # screenshots of the pages as they are today
├── a.html  a.png        # one static mockup per variant, and its screenshot
├── b.html  b.png
└── states/              # optional: one screenshot per state when the matrix needs more than words
```

1. **Reference inventory.** Screenshots of the affected page and of its sibling pages: the other pages where the same section or interaction already appears, or will have to appear. The existing components and classes the variants reuse, by path. Two or three widely used products and how each handles the same thing, one line each, with what to take from it.
2. **Two or three variants.** Each is a static HTML mockup built from the project's real design tokens and component classes, so it renders the way the product would; where `prototype.surface` is `storybook`, a story per variant replaces the HTML file. Each variant has a screenshot next to it. One variant may be the plainest reading; the others differ in something a person would actually choose between (where it sits, how it opens, what it shows first), not in colour.
3. **State matrix.** For the variants, what each of these looks like: empty, loading, error, no permission, and any state the feature itself adds (too many items, offline). One row per state, a sentence or a screenshot.
4. **The approval line.** The first line under the title is `Approved: pending` until a person picks. They (or the agent, writing down what they said) change it to `Approved: <variant id> — <who>, YYYY-MM-DD`, plus any adjustments they asked for in one line. Nothing else marks the node done.

`config.yaml` `ui.design_system` (schema: `references/config-schema.md`) says where the tokens and component classes are. Without it, find them in the codebase and name the paths in the inventory; never draw a mockup from generic styles, because the point is to see the product, not a sketch.

## README.md format

```markdown
# UI proposal: <what is being added>

Approved: pending

## Question
<the node's question, e.g. "Where does the share action live on the order page, and what opens when it is pressed?">

## Reference inventory
- Affected page: <route or file> — reference/<file>.png
- Sibling pages: <page> — reference/<file>.png (has / will need the same <section or interaction>)
- Reused components: <path> (<what for>)
- Common products: <product> — <how it does this, one line>

## Variants
| Id | Mockup | Screenshot | What differs |
|----|--------|------------|--------------|
| a | a.html | a.png | <one line> |
| b | b.html | b.png | <one line> |

## State matrix
| State | a | b |
|-------|---|---|
| empty | ... | ... |
| loading | ... | ... |
| error | ... | ... |
| no permission | ... | ... |
```

## How each phase uses it

| Phase | What it does with the proposal |
|-------|-------------------------------|
| `/beat:explore` | Builds it when the trigger above holds and the shape has settled, as a `prototype` node, then stops for a person to pick; `small` / `standard` wait for the pick (or exit `blocked`), a `too-big` route keeps the node as a blocker. Prints the `UI:` line above `Exit:` either way. |
| `/beat:to-issue` | Refuses to open a ready issue while the node says `Approved: pending`. Puts the approved screenshot, the state matrix and the reference inventory in the issue's screens section. |
| `/beat:design` | Writes the `## Screen structure` section of `design.md` from it: before and after, sibling pages aligned now or deferred, UI rules cited, the approved mockup linked. |
| `/beat:plan` | Adds the User experience review role and a task that produces screenshots of the build and stores them where `ui.screenshots` says. |
| `/beat:verify` | Dimension 6: puts each build screenshot next to the approved mockup and lists the differences. |
| `/beat:archive` | Puts the screenshots, or where they are stored, in the PR body, and lists the UI decisions the run made on its own. |

## Unattended runs

Explore is never unattended, so the pick always happens with a person there. A later phase that runs unattended and finds a change that meets the trigger with no approved proposal does not choose a layout: that is on the brief list in `references/unattended-mode.md`, and it writes a brief and stops. The `UI:` classification on an issue (`none`, `existing (…)`) is a stated value, but following it when the trigger plainly holds would drop the check this change needs, so it is the exception in "A stated value is never replaced": a brief, not a judgement. UI details inside the approved structure (spacing, an icon, the wording of an empty state) may be taken as `judgement: ui: …` lines in `decisions/assumed.md`; archive lists those lines with screenshots in the PR so a person sees each one.

## Screenshots of the build

`config.yaml` `ui.screenshots` names where the screenshots of the implemented screens are kept: a repository path, or a CI artifact name that the project's CI uploads. Without it, the plan's screenshot task writes them under `beat/changes/<name>/screenshots/`, which archive carries into the archived directory. One screenshot per state in the approved variant's state matrix, named after the state (`empty.png`, `error.png`), on the same viewport as the mockup.
