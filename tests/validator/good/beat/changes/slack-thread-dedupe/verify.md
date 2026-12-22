---
change: slack-thread-dedupe
date: 2026-06-11
sha: 3f9c1a2
mode: full
round: 1
findings:
  - { id: F1, severity: CRITICAL, dimension: 1B, scenario: "Duplicate button press is ignored", file: "packages/slack-bot/src/hitl.ts:88", fix: "Add the double-submit test and dedupe on message_ts", status: open }
  - { id: F2, severity: WARNING, dimension: 1C, scenario: "", file: "packages/slack-bot/src/__tests__/hitl.test.ts", fix: "Assert on the reply, not toHaveBeenCalledWith", status: fixed }
  - { id: F3, severity: WARNING, dimension: 6, scenario: "", file: "packages/slack-bot/src/ThreadList.tsx", fix: "Empty state shows a bare list; the approved mockup shows the hint text", status: fixed, reach: reachable }
---
## Verify Report -- slack-thread-dedupe
(body for humans)
