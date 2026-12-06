#!/bin/bash
# Every deterministic check, in seconds, no LLM. CI runs exactly this.
# Afterwards it names the LLM suites your diff against main calls for.
set -uo pipefail
cd "$(dirname "$0")/.."
fail=0
step() { echo "== $1"; shift; if "$@"; then :; else echo "FAILED: $*"; fail=1; fi; }
step "references and scripts in sync (fix: node scripts/sync-references.mjs)" node scripts/sync-references.mjs --check
step "repo lint" node tests/repo/lint-repo.mjs
step "schema docs match the validator" node tests/repo/schema-drift.mjs
step "validator and lint fixtures" bash -c 'out=$(bash tests/validator/run.sh 2>&1); rc=$?; echo "$out" | grep -E "^FAIL" ; echo "$(echo "$out" | grep -c "^PASS") passed"; exit $rc'

base=$(git merge-base HEAD origin/main 2>/dev/null || git merge-base HEAD main 2>/dev/null || echo "")
if [ -n "$base" ]; then
  changed=$( { git diff --name-only "$base"; git ls-files --others --exclude-standard; } | sort -u)
  suites=""
  for s in $(echo "$changed" | sed -n 's|^skills/\([^/]*\)/SKILL\.md$|\1|p'); do
    if git diff "$base" -- "skills/$s/SKILL.md" | grep -qE '^[-+]description:'; then suites="$suites tests/skill-triggering/run-all.sh"; fi
    if git diff "$base" -- "skills/$s/SKILL.md" | grep -qE '^[-+].*(HARD-GATE|Rationalization|Red Flag|MUST|NEVER)'; then suites="$suites tests/pressure/run-all.sh"; fi
    suites="$suites tests/skill-content/run-all.sh"
  done
  if echo "$changed" | grep -qE '^(skills/[^/]*/[^/]*-prompt\.md|references/|hooks/)'; then suites="$suites tests/skill-content/run-all.sh"; fi
  if echo "$changed" | grep -qE '^tests/pressure/'; then suites="$suites tests/pressure/run-all.sh"; fi
  suites=$(echo $suites | tr ' ' '\n' | sort -u)
  if [ -n "$suites" ]; then echo "== LLM suites this diff calls for (minutes each, non-deterministic: rerun a single failure once)"; echo "$suites" | sed 's/^/   /'; fi
fi
[ $fail -eq 0 ] && echo "check: ok" || { echo "check: FAILED"; exit 1; }
