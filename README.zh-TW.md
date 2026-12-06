[English](README.md) | 繁體中文

# Beat

先想清楚，再寫程式。Beat 是一個 Claude Code 外掛，讓你在動手寫 code 之前先寫好 [Gherkin](https://cucumber.io/docs/gherkin/) scenario — 再從這些規格驅動 TDD 實作。

## 問題

```
你：「加一個使用者登入功能」
Claude：*寫了 400 行程式碼，漏掉速率限制，
        測試是事後補的，edge case 在 PR review 才浮出來*
```

## 用了 Beat 之後

```
你：/beat:design add-user-login

Beat 產出：
┌───────────────────────────────────────────────┐
│ Feature: 使用者登入                            │
│                                               │
│   Scenario: 用正確憑證成功登入                   │
│   Scenario: 密碼錯誤顯示錯誤訊息                 │
│   Scenario: 連續失敗 5 次後鎖定帳號              │
│   Scenario: 閒置 30 分鐘後 session 過期          │
│   Scenario: 從新裝置登入寄送通知信                │
└───────────────────────────────────────────────┘

你：/beat:apply

Beat 用 TDD 逐一實作每個 scenario：
  ✗ 寫測試：「連續失敗 5 次後鎖定帳號」  (紅燈)
  ✓ 實作鎖定邏輯                        (綠燈)
  ✓ 重構                               (整理)
  → 下一個 scenario...
```

每個 scenario 都有測試。每個測試都連回規格。沒有遺漏。

## 安裝

**從外掛市集：**

```shell
/install kirkchen/beat
```

**或本地安裝：**

```bash
claude --plugin-dir /path/to/beat
```

**在 Codex 上：**

```bash
codex plugin marketplace add https://github.com/kirkchen/beat
```

然後在 Codex 的 plugins 面板安裝 `Beat`。完整流程與取代 SessionStart hook 的 AGENTS.md 片段見 [docs/INSTALL-CODEX.md](docs/INSTALL-CODEX.md)。

**用 `npx skills add`**（任何會讀 `SKILL.md` 資料夾的 agent）：

```bash
npx skills add kirkchen/beat --skill design   # 單一 skill
npx skills add kirkchen/beat                  # 全部
```

每個 skill 資料夾都是自足的：它讀的 schema（`references/`）和它跑的 lint script（`scripts/`）會一起被複製。script 需要 Node 18+。

接著在你的專案中：

```bash
/beat:setup    # 偵測技術棧，建立 beat/config.yaml 與 agent docs
```

### 升級到 0.6

0.6 把詞彙表從 `beat/` 底下搬到專案根目錄的 `GLOSSARY.md`，並新增 `CODING_STANDARDS.md`、`docs/agents/issue-tracker.md` 與 `## Agent docs` 區塊。skill 不再讀舊路徑。把 [docs/migrations/0.6-project-layout.md](docs/migrations/0.6-project-layout.md) 貼給在你專案裡執行的 agent，它會搬移詞彙表、改寫指向舊路徑的引用、照 Beat 的範本寫出三份 agent docs，最後用 `validate-beat.mjs --layout` 檢查。

## 快速開始 — 3 個指令

大部分的變更只需要這三步：

```bash
/beat:design fix-expired-session    # 描述行為變更 → 產生 Gherkin
/beat:apply                         # TDD：寫測試 → 實作 → 下個 scenario
/beat:archive                       # 同步 feature 到 living docs，收尾
```

複雜的變更可以在 archive 前加上 `/beat:verify` — 它會派一個獨立的 agent 驗證你的實作是否符合規格，抓出實作者自身 context 容易忽略的缺漏。

Beat 在你需要時可以擴展（見[完整 Pipeline](#完整-pipeline)），但簡單路徑就能應付日常修 bug 和小功能。

## 已有程式碼？從 Distill 開始

大部分 BDD 工具只能用在新程式碼。Beat 也能反向操作 — 從**既有程式碼**萃取 Gherkin：

```bash
/beat:distill src/billing/          # 讀取程式碼，產生 feature 檔
```

```gherkin
@distilled @behavior @happy-path
Scenario: 月結帳單自動調整短月天數
  Given 訂閱的帳單日設為 31 號
  When 二月帳單週期執行
  Then 扣款日調整為 28 號
```

現在你有了系統實際行為的 living documentation。下次修改帳單邏輯時，Beat 已知道有哪些行為存在、該寫哪些測試。

**這是既有專案的建議進入點。** 先 distill，再用完整 pipeline 處理後續變更。

## 完整 Pipeline

```
explore ──exit──► [to-issue ──label──►] design → plan → apply ⇄ verify → archive
```

| 指令 | 做什麼 | 什麼時候用 |
|------|--------|-----------|
| `/beat:explore` | 思考、釐清想法，不寫 code | 需求不明確、腦力激盪 |
| `/beat:to-issue` | 把定案的 explore 結論寫成 tracker issue（或 epic 加 sub-issue） | 要交給 orchestrator 或之後由別人接手 |
| `/beat:design` | 建立變更 + 產生規格 | 開始任何變更 |
| `/beat:plan` | 任務拆解 + 多角色審查 | 複雜功能（5+ scenario） |
| `/beat:apply` | 逐 scenario TDD 實作 | 每次變更 |
| `/beat:verify` | 獨立驗證，比對規格 | 上線前驗證複雜變更 |
| `/beat:archive` | 同步 feature + 歸檔 | 每次變更完成後 |

**依變更大小選路徑：**

| 變更規模 | 指令 | 範例 |
|---------|------|------|
| Bug 修復 | `design (minimal) → apply → verify → archive`：plan 只跑一個審查角色、verify 派一個 subagent | 修正日期計算的 off-by-one |
| 功能開發 | `design → plan → apply → verify → archive` | 新增密碼重設流程 |
| 一個 change 裝不下 | `explore` 宣告 `too-big` → 建 `beat/routes/<name>/` 地圖 → 每個節點各自是一個 change | 支付處理系統 |
| 要先看到東西才能決定 | `explore` 宣告 `blocked` → research（agent 跑）/ prototype（storybook，人選方案）/ decision 節點 → 再 explore | 「回覆要開 thread 還是 inline？」 |

每個變更都在 `beat/changes/<name>/` 中，用 `status.yaml` 追蹤進度。`/beat:explore` 結束時會宣告走哪條路；`/beat:verify` 把 findings 寫進 `verify.md`，`/beat:apply fix-from-verify` 逐條處理；每個 skill 結尾都有 `## Beat Handoff` 區塊說明下一步指令。

## Beat 產出什麼

每個變更可包含這些 artifact（你選擇要哪些）：

| Artifact | 預設 | 用途 |
|----------|------|------|
| `features/*.feature` | **包含** | Gherkin scenario — 行為規格 |
| `proposal.md` | 可選 | 為什麼要做這個變更 |
| `design.md` | 可選 | 技術決策 |
| `tasks.md` | 可選 | 實作計畫 |

純技術性變更（重構、工具鏈、依賴升級）可以完全跳過 Gherkin，改由 `proposal.md` 驅動。

## Beat 在你的專案裡寫什麼

```
<project>/
├── GLOSSARY.md                  # Layer 1 詞彙表（lazy，第一個詞出現時才建）
├── CODING_STANDARDS.md          # reviewer 執行的判斷規則（/beat:setup）
├── CLAUDE.md 或 AGENTS.md       # 加一段 "## Agent docs"，指向這三個檔案（/beat:setup）
├── docs/
│   ├── adr/NNNN-slug.md         # Layer 2 決策（lazy）
│   └── agents/issue-tracker.md  # tracker、label、dispatch label（/beat:setup；/beat:to-issue 必需）
└── beat/
    ├── config.yaml              # 可選的專案設定
    ├── ARCHITECTURE.md          # Layer 3 hub（lazy）
    ├── changes/<name>/          # 每個變更一個目錄；完成的放 archive/
    ├── routes/<name>/           # 一個 change 裝不下的工作（lazy）
    └── features/<capability>/   # living feature 檔，由 archive 同步
```

完整對照（哪個 skill 建哪個檔、哪些是 lazy）以 `references/project-layout.md` 為準。

## Living Documentation（三層）

除了 per-change artifact，Beat 也維護 **專案層級** living docs。三層全部 lazy — 第一次需要時才建，不會 preemptively 建立。

| Layer | 檔案 | 格式 | 由誰維護 |
|-------|------|------|---------|
| **1. 詞彙表** | 專案根目錄的 `GLOSSARY.md` | 領域詞彙（每個概念只有一個正統詞） | `/beat:design`（寫 gherkin 前 4 challenge）、`/beat:distill`（從 code 萃取 term 時檢查）、`/beat:archive`（sync 前掃未定義 term） |
| **2. 決策** | `docs/adr/NNNN-slug.md` | 1-3 句 ADR，需通過 hard-to-reverse + surprising + real trade-off 三條件 gate | `/beat:explore`（捕捉決策時）、`/beat:design`（每個 Key Decision）、`/beat:plan`（review 拒絕方案時）、`/beat:apply`（實作中浮現時）、`/beat:distill`（從 code 還原的決策）、`/beat:archive`（last-mile sweep） |
| **3. 結構** | `beat/ARCHITECTURE.md` + module `README.md` | Hub 圖 + 每個 module 的職責/interface/依賴 | `/beat:design`（module 層級變更時建議更新 hub）、`/beat:apply`（改 public interface 時 prompt、新 module 時 offer scaffold）、`/beat:distill`（offer module README scaffold）、`/beat:verify`（Dimension 5，advisory） |

三個格式定義在 `references/context-format.md` / `adr-format.md` / `architecture-format.md`。詞彙釐清需要深入時可以選擇性 invoke `mattpocock-skills:grill-with-docs`。

## 測試架構

Beat 透過輕量級文字註解連結 feature 檔和測試 — 不需要框架、不需要建置步驟、適用任何語言：

**在 `.feature` 檔中：**
```gherkin
@behavior @happy-path
# @covered-by: src/billing/__tests__/date-calc.test.ts
Scenario: 月結帳單自動調整短月天數
```

**在測試檔中：**
```typescript
// @feature: monthly-billing.feature
// @scenario: 月結帳單自動調整短月天數
describe('月結帳單', () => {
  it('自動調整短月天數', () => { ... })
})
```

`/beat:verify` 自動檢查這些連結 — 沒有 scenario 缺測試，也沒有測試缺 scenario。

三層測試，各自使用專案自己的框架：

| 層級 | Tag | 範例 |
|------|-----|------|
| **E2E** | `@e2e` | 完整使用者旅程，經過 UI |
| **行為測試** | `@behavior` | 商業邏輯，帶 `@covered-by` 追蹤 |
| **單元測試** | — | 技術細節，不綁 feature |

## Lint 工具

讀檔就能判定的檢查是 script，不是 prompt。每個 skill 都在 `skills/<name>/scripts/` 帶著它們（Node 18+，不需套件）：

- `validate-beat.mjs`：`status.yaml`、route 的 `status.yaml`、`verify.md`、`beat/config.yaml`、殘留的 `.feature.orig`；`--change <name>` 只看一個 change，另有 `--pre-archive`、`--stale-paths`、`--handoff`、`--layout`（專案結構）。
- `lint-features.mjs`：`@covered-by` 目標與標註、每個 scenario 一個 layer tag、user story、已知 tag、placeholder、README 索引。

skill 在固定步驟跑它們（design 與 distill 在 commit 前、apply 每個 scenario 後、verify 派 subagent 前、archive 搬移前後），把列出來的錯修掉。要接進自己的 CI，指向安裝好的 plugin 或複製那兩個檔案：

```bash
node skills/verify/scripts/validate-beat.mjs .          # active change、route、config
node skills/verify/scripts/lint-features.mjs             # 所有 feature 檔
```

專案專屬的 tag 放在 `beat/config.yaml` 的 `lint:`。見 `references/lint-tools.md`。

## 設定

`/beat:setup` 會自動偵測你的技術棧。所有設定都是可選的：

```yaml
# beat/config.yaml
language: zh-TW               # Artifact 語言（BCP 47）
context: |                     # 專案背景
  Express API, PostgreSQL, Vitest for testing
testing:
  behavior: vitest             # 用於 @behavior scenario
  e2e: playwright              # 用於 @e2e scenario
rules:
  gherkin:
    - "每個 feature 最多 5 個 scenario"
  adr:                         # 套用在每個 ADR 觸發點
    - "在 docs/adr/README.md 加一列索引"
```

## 搭配的 Skill

Beat 持有狀態（`status.yaml`、route、`verify.md`）和階段順序。另外兩組 skill 在固定的點接進來。兩組都不是必要的；沒裝時各自退回比較簡單的內建步驟。

**[superpowers](https://github.com/obra/superpowers)** 負責階段「內部」的紀律：

| Beat 階段 | 呼叫 | 沒有時 |
|----------|------|-------|
| explore | `brainstorming`：把工作分成 Spike / Bounded / Architectural，explore 據此對應出口 | 直接對話 |
| design、plan、apply、distill | `using-git-worktrees`：隔離這個 change | 在目前分支工作 |
| design | 寫 proposal / design.md 前先 `brainstorming` | 照描述直接寫 |
| plan | `writing-plans`：產生 tasks.md | 簡單 checklist |
| apply | `test-driven-development`；卡住時 `systematic-debugging`；獨立 task 用 `subagent-driven-development` | 測試照樣要有，儀式少一點 |
| archive | `finishing-a-development-branch`：archive commit 之後的 merge / PR | 手動 push 與開 PR |

**[mattpocock-skills](https://github.com/mattpocock/skills)** 負責流程「邊緣」的工具：Beat 需要先拿到一個答案才能往下走的時候。

| Beat 時機 | 呼叫 | 沒有時 |
|----------|------|-------|
| design 遇到真的有歧義的 domain 名詞 | `grill-with-docs`：一次一題的追問，寫進 glossary 與 ADR | 內建的四挑戰檢查 |
| explore 以 `blocked` 結束，節點 `type: research` | `research`：無人值守的調查，結果寫成 markdown 檔 | 自己查，把結果路徑記進節點 |
| explore 以 `blocked` 結束，節點 `type: prototype`，且 `config.yaml` 沒設 `prototype.surface` | `prototype`：丟棄式的原型，回答設計問題 | 在專案自己放原型的地方做（Storybook、CLI、單頁） |
| archive 之後 | `retro`：把這次 change 學到的變成 lint 規則、hook 或 steering 檔 | 手動改 `config.yaml` rules 與 CLAUDE.md |

判斷方式：某個階段需要「更嚴謹」（想清楚、先寫測試、好好收尾 branch）就是 superpowers；某個階段需要「它自己產不出來的東西」（一個答案、一個原型、一份 glossary、一個教訓）就是 mattpocock。Beat 不會把狀態交給任何一方，只是呼叫它們、把結果拿回來。

### 無人值守模式

沒有人盯著的呼叫端（script、CI job、orchestrator）執行某個階段時，加上 `--unattended`（`/beat:apply <name> --unattended`），skill 就改照 `references/unattended-mode.md` 走：每個問題取預設值（記在 `decisions/assumed.md`）；呼叫端明講的值不會被換掉；符合 ADR 門檻、`config.yaml` `sensitive` 情境，或落在 brief 清單（改變行為、介面或 schema，或拿掉一項檢查）的決定，會寫成十行的 brief（`references/decision-brief.md`），該次執行以 `blocked-on: decision` 停下；handoff 區塊帶 `blocked-on` / `decision` / `sensitive` / `diverging`，由呼叫端決定繼續、停下等人，或再跑一輪。這個區塊就是全部的契約，Beat 不知道是誰呼叫它。Archive 會 push 並開一個 ready 的 PR，內含「決定與影響」小節。人出現在 explore、PR，以及執行因 brief 停下的地方。`references/unattended-mode.md` 與 `references/handoff-report.md` 是依據；`docs/proposals/unattended-change-flow.md` 是原始設計，裡面仍描述 0.10.0 已移除的 nonce 與 stage-result 行。

## 設計原則

- **行為優先於實作** — scenario 描述系統做什麼，不描述怎麼做
- **檔案系統即狀態** — `status.yaml` + 目錄結構，沒有資料庫，完全可 git 追蹤
- **可選就是真的可選** — ceremony 隨複雜度調整，不是一體適用
- **框架無關** — 適用任何語言、任何測試框架
- **獨立驗證** — `/beat:verify` 用全新 agent 避免確認偏差

完整設計哲學見 [docs/DESIGN_PRINCIPLES.zh-TW.md](docs/DESIGN_PRINCIPLES.zh-TW.md)。

## 授權

MIT
