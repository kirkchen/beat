# Beat

A Claude Code / Codex plugin. The product is the skills in `skills/<name>/SKILL.md`, which run a BDD workflow inside a user's project; there is no application code.

- `references/` and `scripts/` are the source. `skills/*/references/` and `skills/*/scripts/` are generated copies: edit the source, then run `node scripts/sync-references.mjs`.
- Run `tests/check.sh` before committing. It is deterministic, takes seconds, and names the LLM suites your diff needs.

## Domain

Pipeline: `explore → [to-issue] → design → plan → apply ⇄ verify → archive`. `distill` goes code → spec and flows distill → verify → archive.

- `status.yaml` is the only state machine (`references/status-schema.md`). Phase moves forward only. `/beat:verify` records its outcome in `verification` and never advances phase.
- Route node status is derived from changes and result files, never written (`references/route-schema.md`).
- The schema docs in `references/` and `scripts/validate-beat.mjs` change together; then audit every skill that reads or writes that file.
- A rule that can be a script goes in `scripts/validate-beat.mjs` or `scripts/lint-features.mjs`, and the skill prose shrinks to "run it, fix what it lists". Skills call them as `node <skill-dir>/scripts/<name>.mjs`.
- Every skill ends with the `## Beat Handoff` block (`references/handoff-report.md`). It is the whole output contract: Beat knows nothing about any particular caller, so no caller-specific syntax, reply format or output line goes into a skill.
- Unattended mode is on only when the invocation carries `--unattended`; it is never inferred. A value the input states is never replaced.
- Gherkin is mandatory by default; a purely technical change may skip it, and then the proposal drives plan, apply and verify.
- Project-level paths Beat writes are defined in `references/project-layout.md`; skills point at it instead of hardcoding paths.
- Living docs (`GLOSSARY.md`, `docs/adr/`, `beat/ARCHITECTURE.md`) are lazy: created on first need, offered, never forced.
- Superpowers skills are invoked for rigor inside a phase, each with an inline fallback; Beat's phases decide the next step, not theirs.
- Pressure tests assert the rule the prompt pressures and nothing more; a scenario whose assertion cannot fail is not a test.

`docs/DESIGN_PRINCIPLES.md` holds the reasoning behind these. Read it before a change that spans several skills or alters direction.
