# 任务协议（人类可读 · 热状态）

> Agent 每 session 开场阅读本文；「意图」可由 **afterAgentResponse** hook 根据助手文末 structured 块自动刷新（见 **harness/README.md**）。**切勿将此文件纳入语义/RAG 向量索引**。

与 **HANDOFF.json**、**.data/harness-runtime.json** 分工见 **harness/README.md**。

<!-- harness:intent:start -->

## 当前功能

—

## 已完成

-

## 下一步

-

## 阻塞

-

## 备注

-

<!-- harness:intent:end -->

---

## 提交记录（自动生成）

每条对应一次 **git commit**（按时间顺序追加）。禁用：`HARNESS_SKIP_COMMIT_PROTOCOL_LOG=1` 或内部同步提交。

<!-- harness:commit-log:start -->





















- **2026-07-17T01:23:12+08:00** · `4e93128` · chore: 会话收尾 2026-07-16 17:23
- **2026-07-17T01:23:13+08:00** · `e6af2d6` · chore: handoff (cursor hook)
- **2026-07-18T15:28:49+08:00** · `996f0c6` · docs(competitor-monitor): lock share-link report and refresh ops contracts
- **2026-07-18T15:41:49+08:00** · `b35716c` · docs(competitor-monitor): lock CSV export 10k limit contract
- **2026-07-24T21:35:35+08:00** · `a2b9dc2` · chore: 会话收尾 2026-07-24 13:35
- **2026-07-24T21:35:42+08:00** · `837fa60` · chore: handoff (cursor hook)
- **2026-07-24T21:51:18+08:00** · `29c0569` · chore: handoff (cursor hook)
- **2026-07-24T22:13:02+08:00** · `bca977a` · chore: 会话收尾 2026-07-24 14:13
- **2026-07-24T22:13:04+08:00** · `3e56131` · chore: handoff (cursor hook)
- **2026-07-27T13:57:27+08:00** · `2743da1` · fix(competitor-monitor): 对齐商品卡榜契约并加固 live 采集
- **2026-07-29T11:46:39+08:00** · `067af3b` · feat(competitor-monitor): 落地观察质量契约与发现漏斗

<!-- harness:commit-log:end -->

---

## 提交改动明细（自动生成 · commit session）

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：`git show` 的提交说明 + **--stat**）。需要 **完整 unified diff** 时：提交前设置环境变量 `HARNESS_COMMIT_PROTOCOL_PATCH=1`。禁用本节（仍保留单行「提交记录」）：`HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1`。

<!-- harness:commit-detail:start -->





















#### `4e93128` · 2026-07-17 01:23:12 +0800 · chore: 会话收尾 2026-07-16 17:23

_medium + stat_

~~~text
commit 4e93128a3e60a8d9c2f69f99d469008fcf6b7833
Author: Cursor Hook <hook@local>
Date:   Fri Jul 17 01:23:12 2026 +0800

    chore: 会话收尾 2026-07-16 17:23
    
    继续决策 结束了吗，1

 .agents/skills/doudian-draft-edit/SKILL.md         | 428 +++++++++++++
 .agents/skills/doudian-master/SKILL.md             |  40 ++
 .agents/skills/doudian-master/agents/openai.yaml   |   4 +
 .../references/architecture/project-map.md         |  62 ++
 .../references/indexes/features-and-commands.md    |  68 +++
 .../doudian-master/references/indexes/scripts.md   |  28 +
 .../references/operations/live-safety.md           |  42 ++
 .../references/operations/login-and-profiles.md    |  52 ++
 .../references/runbooks/edit-draft-goods.md        |  71 +++
 .../references/runbooks/mobile-appium.md           |  29 +
 .agents/skills/openspec-apply-change/SKILL.md      | 159 +++++
 .agents/skills/openspec-archive-change/SKILL.md    | 117 ++++
 .agents/skills/openspec-explore/SKILL.md           | 287 +++++++++
 .agents/skills/openspec-propose/SKILL.md           | 111 ++++
 .agents/skills/openspec-sync-specs/SKILL.md        | 147 +++++
 .agents/skills/source-command-opsx-apply/SKILL.md  | 159 +++++
 .../skills/source-command-opsx-archive/SKILL.md    | 164 +++++
 .../skills/source-command-opsx-explore/SKILL.md    | 176 ++++++
 .../skills/source-command-opsx-propose/SKILL.md    | 111 ++++
 .agents/skills/source-command-opsx-sync/SKILL.md   | 147 +++++
 .agents/skills/xiaofeng-uploader/SKILL.md          |  72 +++
 .claude/settings.json                              |   5 +
 .codex/hooks.json                                  | 101 +++
 .cursor/hooks.json                                 |   5 +
 .serena/project.yml                                |  87 ++-
 AGENT_TASK_PROTOCOL.md                             | 337 ----------
 HANDOFF.json                                       |   8 +-
 docs/harness/hooks/README.md                       |   1 +
 .../harness/hooks/after-file-obsidian-timestamp.md |  26 +
 harness/README.md                                  |   3 +-
 harness/cli/stamp-obsidian.mjs                     |  25 +
 harness/harness.env                                |   3 +
 harness/hooks/after-file-obsidian-timestamp.mjs    |  45 ++
 harness/lib/hook-script-descriptions.json          |   1 +
 harness/lib/obsidian-timestamps.mjs                | 106 ++++
 harness/test/obsidian-timestamps.test.mjs          |  59 ++
 obsidian-kb/AGENTS.md                              |  11 +
 obsidian-kb/Features/competitor-monitor/CONTEXT.md |  74 +++
 .../Features/competitor-monitor/Decision Map.md    | 312 ++++++++++
 .../competitor-monitor/OpenSpec/Change Log.md      |  31 +
 .../Phase 1 Observe Implementation Plan.md         | 424 +++++++++++++
 obsidian-kb/Features/competitor-monitor/README.md  | 677 +++++++++++++++++++++
 .../Research/Compass Demand Signals.md             |  69 +++
 .../Research/Compass Sales Data.md                 |  88 +++
 .../Research/Douyin Share Link Identity.md         |  87 +++
 obsidian-kb/Features/competitor-monitor/Run Log.md | 125 ++++
 .../xf-ali-find-low-goods/OpenSpec/Change Log.md   |   4 +
 .../Features/xf-ali-find-low-goods/README.md       |   6 +-
 .../Features/xf-ali-find-low-goods/Run Log.md      |   4 +
 obsidian-kb/Platform/Code Standards.md             |   6 +-
 obsidian-kb/Platform/Harness.md                    |   6 +-
 obsidian-kb/Platform/OpenSpec.md                   |   6 +-
 obsidian-kb/Platform/Repo Layout.md                |   6 +-
 obsidian-kb/README.md                              |  13 +
 obsidian-kb/_HOME.md                               |   7 +-
 .../_Templates/Feature/OpenSpec/Change Log.md      |   4 +
 obsidian-kb/_Templates/Feature/README.md           |   6 +-
 obsidian-kb/_Templates/Feature/Run Log.md          |   4 +
 .../.openspec.yaml                                 |   2 +
 .../design.md                                      | 186 ++++++
 .../proposal.md                                    |  54 ++
 .../specs/bounded-agent-annotations/spec.md        |  23 +
 .../specs/competitor-daily-report/spec.md          |  38 ++
 .../specs/competitor-market-observation/spec.md    |  42 ++
 .../specs/competitor-operations-control/spec.md    |  38 ++
 .../specs/operation-workflow-runtime/spec.md       |  34 ++
 .../same-product-competition-evidence/spec.md      |  31 +
 .../specs/source-cost-pricing/spec.md              |  46 ++
 .../tasks.md                                       |  93 +++
 package.json                                       |   2 +
 70 files changed, 5466 insertions(+), 379 deletions(-)

~~~

---

#### `e6af2d6` · 2026-07-17 01:23:13 +0800 · chore: handoff (cursor hook)

_medium + stat_

~~~text
commit e6af2d65f05f0695b4f9cba750000fd9c46a0f25
Author: Cursor Hook <hook@local>
Date:   Fri Jul 17 01:23:13 2026 +0800

    chore: handoff (cursor hook)

 AGENT_TASK_PROTOCOL.md |  98 ++++++++++++++++++++++++++++++++++++++-
 HANDOFF.json           | 122 +++++++++++++++++++++++++++++++++++++++----------
 2 files changed, 195 insertions(+), 25 deletions(-)

~~~

---

#### `996f0c6` · 2026-07-18 15:28:49 +0800 · docs(competitor-monitor): lock share-link report and refresh ops contracts

_medium + stat_

~~~text
commit 996f0c64c988bf18445190e9529535a9e62ddc6e
Author: Cursor Hook <hook@local>
Date:   Sat Jul 18 15:28:49 2026 +0800

    docs(competitor-monitor): lock share-link report and refresh ops contracts
    
    Capture provisional shop identity, refresh_share_link lifecycle, and maintenance alert export rules in OpenSpec and Obsidian KB.
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 HANDOFF.json                                       |   8 +-
 obsidian-kb/AGENTS.md                              |   2 +-
 obsidian-kb/Features/competitor-monitor/CONTEXT.md |   2 +-
 .../Features/competitor-monitor/Decision Map.md    |  64 +++-
 .../competitor-monitor/OpenSpec/Change Log.md      |  44 ++-
 .../Phase 1 Observe Implementation Plan.md         |   4 +-
 obsidian-kb/Features/competitor-monitor/README.md  |  64 +++-
 .../Research/Compass Demand Signals.md             |   2 +-
 .../Research/Compass Sales Data.md                 |   2 +-
 .../Research/Douyin Share Link Identity.md         | 374 ++++++++++++++++++++-
 obsidian-kb/Features/competitor-monitor/Run Log.md |  12 +-
 .../xf-ali-find-low-goods/OpenSpec/Change Log.md   |   2 +-
 .../Features/xf-ali-find-low-goods/README.md       |   2 +-
 .../Features/xf-ali-find-low-goods/Run Log.md      |   2 +-
 obsidian-kb/Platform/Code Standards.md             |   2 +-
 obsidian-kb/Platform/Harness.md                    |   2 +-
 obsidian-kb/Platform/OpenSpec.md                   |   2 +-
 obsidian-kb/Platform/Repo Layout.md                |   2 +-
 obsidian-kb/README.md                              |   2 +-
 obsidian-kb/_HOME.md                               |   2 +-
 .../_Templates/Feature/OpenSpec/Change Log.md      |   2 +-
 obsidian-kb/_Templates/Feature/README.md           |   2 +-
 obsidian-kb/_Templates/Feature/Run Log.md          |   2 +-
 .../design.md                                      |  60 ++++
 .../specs/competitor-daily-report/spec.md          | 122 ++++++-
 .../specs/competitor-market-observation/spec.md    |  20 +-
 .../tasks.md                                       |  36 +-
 27 files changed, 803 insertions(+), 37 deletions(-)

~~~

---

#### `b35716c` · 2026-07-18 15:41:49 +0800 · docs(competitor-monitor): lock CSV export 10k limit contract

_medium + stat_

~~~text
commit b35716cc063097aeb1b6718295fca99a8fc531ef
Author: Cursor Hook <hook@local>
Date:   Sat Jul 18 15:41:49 2026 +0800

    docs(competitor-monitor): lock CSV export 10k limit contract
    
    Confirm single-export cap of 10,000 rows with export_result_limit_exceeded (no partial CSV) across OpenSpec and KB.
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 obsidian-kb/Features/competitor-monitor/Decision Map.md               | 2 ++
 obsidian-kb/Features/competitor-monitor/OpenSpec/Change Log.md        | 1 +
 obsidian-kb/Features/competitor-monitor/README.md                     | 2 ++
 .../competitor-monitor/Research/Douyin Share Link Identity.md         | 1 +
 openspec/changes/build-competitor-monitor-observe-workflow/design.md  | 2 ++
 .../specs/competitor-daily-report/spec.md                             | 4 ++++
 openspec/changes/build-competitor-monitor-observe-workflow/tasks.md   | 1 +
 7 files changed, 13 insertions(+)

~~~

---

#### `a2b9dc2` · 2026-07-24 21:35:35 +0800 · chore: 会话收尾 2026-07-24 13:35

_medium + stat_

~~~text
commit a2b9dc23bc9fb3c9fe1b9d0715a8db943989e64d
Author: Cursor Hook <hook@local>
Date:   Fri Jul 24 21:35:35 2026 +0800

    chore: 会话收尾 2026-07-24 13:35
    
    现在再试试 应该已经好了

 .../skills/competitor-monitor-operations/SKILL.md  |  55 ++
 .../references/commands.md                         |  24 +
 .../references/observe-boundary.md                 |   7 +
 .../scripts/explain-run.mjs                        |  26 +
 .../scripts/repair-run.mjs                         |  26 +
 .../scripts/resume-run.mjs                         |  26 +
 .../scripts/start-daily.mjs                        |  30 +
 .../scripts/status-run.mjs                         |  26 +
 .agents/skills/doudian-master/SKILL.md             |  17 +
 .../references/indexes/features-and-commands.md    |  11 +
 .../references/operations/login-and-profiles.md    |   7 +
 .agents/skills/ui-evaluator/SKILL.md               | 488 +++++++++++
 .claude/commands/opsx/apply.md                     |   5 +-
 .claude/commands/opsx/archive.md                   |   5 +-
 .claude/commands/opsx/explore.md                   |   3 +
 .claude/commands/opsx/propose.md                   |   3 +
 .claude/commands/opsx/sync.md                      |   5 +-
 .../skills/competitor-monitor-operations/SKILL.md  |  47 ++
 .../references/commands.md                         |  24 +
 .../references/observe-boundary.md                 |   7 +
 .../scripts/explain-run.mjs                        |  26 +
 .../scripts/repair-run.mjs                         |  26 +
 .../scripts/resume-run.mjs                         |  26 +
 .../scripts/start-daily.mjs                        |  30 +
 .../scripts/status-run.mjs                         |  26 +
 .claude/skills/openspec-apply-change/SKILL.md      |   7 +-
 .claude/skills/openspec-archive-change/SKILL.md    |   7 +-
 .claude/skills/openspec-explore/SKILL.md           |   5 +-
 .claude/skills/openspec-propose/SKILL.md           |   5 +-
 .claude/skills/openspec-sync-specs/SKILL.md        |   7 +-
 .codex/automations/competitor-monitor-daily.md     |  39 +
 .cursor/commands/opsx-apply.md                     |   4 +-
 .cursor/commands/opsx-archive.md                   |   4 +-
 .cursor/commands/opsx-explore.md                   |   2 +
 .cursor/commands/opsx-propose.md                   |   2 +
 .cursor/commands/opsx-sync.md                      |   4 +-
 .cursor/skills/openspec-apply-change/SKILL.md      |   7 +-
 .cursor/skills/openspec-archive-change/SKILL.md    |   7 +-
 .cursor/skills/openspec-explore/SKILL.md           |   5 +-
 .cursor/skills/openspec-propose/SKILL.md           |   5 +-
 .cursor/skills/openspec-sync-specs/SKILL.md        |   7 +-
 .env.example                                       |  32 +
 .gitignore                                         |   3 +
 .serena/project.yml                                |  77 +-
 HANDOFF.json                                       |   8 +-
 .../Features/competitor-monitor/Decision Map.md    |  10 +-
 .../competitor-monitor/OpenSpec/Change Log.md      |  14 +-
 .../Phase 1 Observe Implementation Plan.md         |  34 +-
 obsidian-kb/Features/competitor-monitor/README.md  | 136 ++--
 .../Research/Compass Sales Data.md                 |   9 +
 .../Live Blockers and Solutions 2026-07-24.md      | 107 +++
 .../Research/Network Routing DIRECT Playbook.md    |  26 +
 obsidian-kb/Features/competitor-monitor/Run Log.md |  49 +-
 .../design.md                                      |   8 +-
 .../proposal.md                                    |   4 +-
 .../screenshots/android-baseline-hierarchy.xml     |   2 +
 .../screenshots/android-baseline.png               | Bin 0 -> 1865152 bytes
 .../screenshots/report-html-0536813f.png           | Bin 0 -> 125458 bytes
 .../screenshots/reports-narrow-390.png             | Bin 0 -> 44898 bytes
 .../screenshots/run-detail-0536813f.png            | Bin 0 -> 61961 bytes
 .../specs/competitor-daily-report/spec.md          |   4 +-
 .../specs/competitor-market-observation/spec.md    |   6 +-
 .../specs/competitor-operations-control/spec.md    |   3 +-
 .../tasks.md                                       | 182 ++---
 .../ui-contract.md                                 | 193 +++++
 .../ui-feedback.md                                 | 186 +++++
 package.json                                       |   3 +-
 reports/competitor-monitor/.gitkeep                |   1 +
 reports/competitor-monitor/latest-complete.html    |   2 +
 reports/competitor-monitor/latest.html             |   2 +
 scripts/_inspect-compass-bundle.ts                 |  25 +
 scripts/check-browser-collect.ts                   |  29 +
 scripts/check-compass-parse.ts                     |  28 +
 scripts/competitor-monitor-daily-schedule.mjs      |  71 ++
 scripts/import-compass-credential.ts               |  39 +
 scripts/probe-compass-rank.ts                      | 288 +++++++
 scripts/probe-compass-urls.ts                      |  62 ++
 src/cli.ts                                         | 111 ++-
 src/features/competitor-monitor/README.md          |  56 ++
 .../adapters/compass/browser-collect.ts            | 356 ++++++++
 .../competitor-monitor/adapters/compass/client.ts  | 153 ++++
 .../adapters/compass/contract.ts                   |  92 +++
 .../adapters/compass/credentials.ts                | 253 ++++++
 .../adapters/compass/formal-snapshots.ts           | 102 +++
 .../competitor-monitor/adapters/compass/index.ts   | 490 +++++++++++
 .../competitor-monitor/adapters/compass/parse.ts   | 431 ++++++++++
 .../adapters/compass/preflight.ts                  | 190 +++++
 .../adapters/douyin-app/deep-dive.ts               | 154 ++++
 .../adapters/douyin-app/identity.ts                | 184 +++++
 .../adapters/douyin-app/index.ts                   | 184 +++++
 .../adapters/douyin-app/product-detail.ts          | 178 ++++
 .../adapters/douyin-app/screenshots.ts             | 145 ++++
 .../adapters/douyin-app/search.ts                  | 203 +++++
 .../adapters/douyin-app/share-collect.ts           | 237 ++++++
 .../adapters/douyin-app/shop-identity.ts           | 119 +++
 .../adapters/douyin-app/variant-match.ts           |  70 ++
 .../adapters/douyin-app/weak-shop.ts               |  78 ++
 .../adapters/xiaofeng/capability.ts                | 138 ++++
 .../adapters/xiaofeng/collect.ts                   | 341 ++++++++
 .../competitor-monitor/adapters/xiaofeng/index.ts  |  11 +
 src/features/competitor-monitor/agent/index.ts     | 163 ++++
 src/features/competitor-monitor/config.ts          |  95 +++
 src/features/competitor-monitor/domain/index.ts    | 299 +++++++
 src/features/competitor-monitor/feedback.ts        | 110 +++
 src/features/competitor-monitor/fixtures.ts        | 337 ++++++++
 src/features/competitor-monitor/index.ts           |  32 +
 src/features/competitor-monitor/maintenance.ts     | 407 ++++++++++
 .../competitor-monitor/refresh-share-link.ts       | 235 ++++++
 src/features/competitor-monitor/report/index.ts    | 391 +++++++++
 src/features/competitor-monitor/retention.ts       | 108 +++
 src/features/competitor-monitor/rules/aggregate.ts | 111 +++
 .../competitor-monitor/rules/feedback-priority.ts  | 196 +++++
 src/features/competitor-monitor/rules/index.ts     |   5 +
 src/features/competitor-monitor/rules/pricing.ts   |  80 ++
 src/features/competitor-monitor/rules/signals.ts   | 163 ++++
 src/features/competitor-monitor/rules/snapshots.ts | 149 ++++
 src/features/competitor-monitor/workflow.ts        | 897 +++++++++++++++++++++
 src/features/index.ts                              |   2 +
 src/features/xf-ali-find-low-goods/index.ts        |  62 +-
 src/operations/index.ts                            |  79 ++
 src/operations/runtime/errors.ts                   |  32 +
 src/operations/runtime/policy.ts                   | 112 +++
 src/operations/runtime/runner.ts                   | 419 ++++++++++
 src/operations/runtime/store.ts                    | 361 +++++++++
 src/operations/runtime/time.ts                     |  90 +++
 src/operations/types.ts                            | 211 +++++
 src/server/main.ts                                 |  13 +
 src/server/operations-routes.ts                    | 351 ++++++++
 src/utils/config.ts                                |  15 +-
 .../fixtures/compass/own-1d.json                   |  12 +
 .../fixtures/compass/rank-1d.json                  |  22 +
 .../fixtures/compass/rank-30d.json                 |  13 +
 .../fixtures/compass/rank-7d.json                  |  13 +
 .../fixtures/compass/search-7d.json                |  16 +
 tests/competitor-monitor/gate-a.test.ts            | 431 ++++++++++
 tests/competitor-monitor/report-pointers.test.ts   | 115 +++
 .../competitor-monitor/rules-and-feedback.test.ts  | 286 +++++++
 tests/competitor-monitor/tracer2-compass.test.ts   | 302 +++++++
 tests/competitor-monitor/tracer3-douyin.test.ts    | 190 +++++
 tests/competitor-monitor/tracer4-xiaofeng.test.ts  | 155 ++++
 tests/fixtures/competitor-monitor/README.md        |  13 +
 tests/fixtures/competitor-monitor/index.json       |  12 +
 tests/mcp/contracts/features-mcp-registry.ts       |   9 +-
 tests/mcp/features/competitor-monitor.md           |  70 ++
 tests/operations/types-contract.test.ts            |  75 ++
 tests/server/operations-routes.test.ts             | 116 +++
 web/src/App.tsx                                    |  10 +-
 web/src/api/operations-client.ts                   | 197 +++++
 web/src/api/operations-types.ts                    | 121 +++
 .../operations/CandidateFeedbackPanel.tsx          | 103 +++
 web/src/layouts/AdminShell.tsx                     |  18 +-
 .../operations/CompetitorMonitorWorkflowPage.tsx   | 201 +++++
 web/src/pages/operations/ReportHistoryPage.tsx     | 161 ++++
 web/src/pages/operations/RunDetailPage.tsx         | 191 +++++
 web/src/pages/operations/TodayOpsPage.tsx          | 206 +++++
 155 files changed, 15319 insertions(+), 276 deletions(-)

~~~

---

#### `837fa60` · 2026-07-24 21:35:42 +0800 · chore: handoff (cursor hook)

_medium + stat_

~~~text
commit 837fa60143b09d35079b79b64adf81ff8dcdeeae
Author: Cursor Hook <hook@local>
Date:   Fri Jul 24 21:35:42 2026 +0800

    chore: handoff (cursor hook)

 AGENT_TASK_PROTOCOL.md | 155 ++++++++++++++++++------------------
 HANDOFF.json           | 212 +++++++++++++++++++++++++++++++++----------------
 2 files changed, 220 insertions(+), 147 deletions(-)

~~~

---

#### `29c0569` · 2026-07-24 21:51:18 +0800 · chore: handoff (cursor hook)

_medium + stat_

~~~text
commit 29c05690e7019f660d485474e7c756f2ad1de92e
Author: Cursor Hook <hook@local>
Date:   Fri Jul 24 21:51:18 2026 +0800

    chore: handoff (cursor hook)

 AGENT_TASK_PROTOCOL.md |  90 ++++--------------------
 HANDOFF.json           | 186 +++----------------------------------------------
 2 files changed, 22 insertions(+), 254 deletions(-)

~~~

---

#### `bca977a` · 2026-07-24 22:13:02 +0800 · chore: 会话收尾 2026-07-24 14:13

_medium + stat_

~~~text
commit bca977a027db3f4db76015bdb3c304db6d198320
Author: Cursor Hook <hook@local>
Date:   Fri Jul 24 22:13:02 2026 +0800

    chore: 会话收尾 2026-07-24 14:13
    
    你直接强制结束

 HANDOFF.json                                       |  8 +++----
 .../Live Blockers and Solutions 2026-07-24.md      | 19 ++++++++++++++++
 reports/competitor-monitor/latest.html             |  4 ++--
 scripts/_inspect-compass-bundle.ts                 | 25 ----------------------
 4 files changed, 25 insertions(+), 31 deletions(-)

~~~

---

#### `3e56131` · 2026-07-24 22:13:04 +0800 · chore: handoff (cursor hook)

_medium + stat_

~~~text
commit 3e56131aad9f9f4a372ae7558f8da9701323e13a
Author: Cursor Hook <hook@local>
Date:   Fri Jul 24 22:13:04 2026 +0800

    chore: handoff (cursor hook)

 AGENT_TASK_PROTOCOL.md | 40 +++++++++++++++++++---------------------
 HANDOFF.json           | 21 ++++++++++++---------
 2 files changed, 31 insertions(+), 30 deletions(-)

~~~

---

#### `2743da1` · 2026-07-27 13:57:27 +0800 · fix(competitor-monitor): 对齐商品卡榜契约并加固 live 采集

_medium + stat_

~~~text
commit 2743da17b5a0197f97d80b4a0f896198e465bb40
Author: Cursor Hook <hook@local>
Date:   Mon Jul 27 13:57:27 2026 +0800

    fix(competitor-monitor): 对齐商品卡榜契约并加固 live 采集
    
    切换 Compass 到已验证的 product_card_hot_v2，改进晓风批量采集与抖音详情校验，并隐藏 Windows 下 Appium/CLI 启动闪窗。
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 HANDOFF.json                                       |   8 +-
 .../Features/competitor-monitor/Decision Map.md    |   4 +
 .../competitor-monitor/Handoff 2026-07-24.md       |  84 ++++++++++
 .../competitor-monitor/OpenSpec/Change Log.md      |   6 +
 obsidian-kb/Features/competitor-monitor/README.md  |   7 +
 .../Live Blockers and Solutions 2026-07-24.md      |  43 +++++
 obsidian-kb/Features/competitor-monitor/Run Log.md |   1 +
 .../design.md                                      |   3 +
 .../specs/competitor-market-observation/spec.md    |  13 ++
 .../tasks.md                                       |   4 +
 reports/competitor-monitor/latest-complete.html    |   4 +-
 reports/competitor-monitor/latest.html             |   4 +-
 scripts/run-appium-with-log.mjs                    |  44 ++++--
 scripts/run-competitor-monitor-with-log.mjs        |  40 +++++
 scripts/xf-draft-bulk.ts                           |  79 +++++++++-
 .../adapters/compass/browser-collect.ts            |  19 ++-
 .../adapters/compass/contract.ts                   |  18 ++-
 .../competitor-monitor/adapters/compass/index.ts   |   2 +
 .../competitor-monitor/adapters/compass/parse.ts   |   7 +-
 .../adapters/douyin-app/deep-dive.ts               |  43 ++---
 .../adapters/douyin-app/product-detail.ts          |  20 ++-
 .../adapters/douyin-app/search.ts                  |  61 +++++++-
 .../adapters/xiaofeng/capability.ts                |   9 ++
 .../adapters/xiaofeng/collect.ts                   | 174 ++++++++++++++++++---
 .../competitor-monitor/adapters/xiaofeng/index.ts  |   1 +
 src/features/competitor-monitor/workflow.ts        |  55 ++++++-
 src/mobile/parse-products.ts                       |  24 ++-
 src/operations/runtime/runner.ts                   |   3 +-
 tests/competitor-monitor/tracer2-compass.test.ts   |  25 +++
 29 files changed, 708 insertions(+), 97 deletions(-)

~~~

---

#### `067af3b` · 2026-07-29 11:46:39 +0800 · feat(competitor-monitor): 落地观察质量契约与发现漏斗

_medium + stat_

~~~text
commit 067af3b65b3f257968565ead63a587058bc9f60c
Author: Cursor Hook <hook@local>
Date:   Wed Jul 29 11:46:39 2026 +0800

    feat(competitor-monitor): 落地观察质量契约与发现漏斗
    
    拆分执行/数据质量/推荐资格三组状态，补齐门槛矩阵、资源预检与 nextRunPlan，并加固抖音/晓风 live 采集与运营页展示。
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .../skills/competitor-monitor-operations/SKILL.md  |   6 +
 .../references/commands.md                         |  12 +-
 .agents/skills/long-term-goal/SKILL.md             | 100 +++++
 .agents/skills/long-term-goal/agents/openai.yaml   |   4 +
 .../skills/competitor-monitor-operations/SKILL.md  |   6 +
 .../references/commands.md                         |  12 +-
 GOAL.md                                            |  58 +++
 HANDOFF.json                                       |   8 +-
 .../Features/competitor-monitor/Decision Map.md    |  19 +-
 .../competitor-monitor/OpenSpec/Change Log.md      |  13 +-
 .../Live Blockers and Solutions 2026-07-24.md      |  85 +++-
 .../Research/Process Review 2026-07-28.md          | 242 +++++++++++
 obsidian-kb/Features/competitor-monitor/Run Log.md |  12 +-
 .../.openspec.yaml                                 |   2 +
 .../design.md                                      | 106 +++++
 .../proposal.md                                    |  43 ++
 .../specs/competitor-discovery-funnel/spec.md      |  36 ++
 .../spec.md                                        |  33 ++
 .../specs/competitor-run-recovery-plan/spec.md     |  33 ++
 .../tasks.md                                       |  35 ++
 package.json                                       |   2 +-
 reports/competitor-monitor/latest-complete.html    |   4 +-
 reports/competitor-monitor/latest.html             |   4 +-
 scripts/_probe-product-share-shop-signals.mjs      | 196 +++++++++
 scripts/_probe-shop-share-id.mjs                   | 349 +++++++++++++++
 scripts/_probe-xiaofeng-cost-gap.mjs               |  40 ++
 src/cli.ts                                         |  38 +-
 src/features/competitor-monitor/README.md          |  58 ++-
 .../adapters/douyin-app/deep-dive.ts               |   9 +-
 .../adapters/douyin-app/foreground.ts              |  21 +
 .../adapters/douyin-app/identity.ts                | 188 +++++++-
 .../adapters/douyin-app/index.ts                   |  16 +-
 .../adapters/douyin-app/product-detail.ts          | 181 +++++++-
 .../adapters/douyin-app/screenshots.ts             |  54 ++-
 .../adapters/douyin-app/search.ts                  | 474 ++++++++++++++++++---
 .../adapters/douyin-app/share-collect.ts           |  69 ++-
 .../adapters/douyin-app/variant-match.ts           | 108 ++++-
 .../adapters/xiaofeng/capability.ts                |   3 +-
 .../adapters/xiaofeng/collect.ts                   |  95 ++++-
 src/features/competitor-monitor/config.ts          |  15 +
 src/features/competitor-monitor/domain/index.ts    | 142 +++++-
 src/features/competitor-monitor/fixtures.ts        |   2 +
 .../competitor-monitor/observation-pack.ts         |  48 +++
 src/features/competitor-monitor/report/index.ts    | 425 +++++++++++++++---
 .../competitor-monitor/resource-preflight.ts       | 213 +++++++++
 src/features/competitor-monitor/rules/aggregate.ts |  16 +-
 src/features/competitor-monitor/rules/discovery.ts | 338 +++++++++++++++
 src/features/competitor-monitor/rules/gates.ts     | 444 +++++++++++++++++++
 src/features/competitor-monitor/rules/index.ts     |   3 +
 src/features/competitor-monitor/rules/labels.ts    | 163 +++++++
 src/features/competitor-monitor/rules/signals.ts   |  44 +-
 src/features/competitor-monitor/workflow.ts        | 468 +++++++++++++++++---
 src/mobile/parse-products.ts                       | 237 ++++++++---
 src/operations/index.ts                            |  10 +
 src/operations/runtime/runner.ts                   |  71 ++-
 src/operations/types.ts                            |  58 +++
 src/server/operations-routes.ts                    |   2 +
 src/utils/edge-persistent.ts                       |  83 +++-
 tests/competitor-monitor/quality-contract.test.ts  | 337 +++++++++++++++
 .../competitor-monitor/rules-and-feedback.test.ts  |  34 ++
 tests/competitor-monitor/tracer3-douyin.test.ts    |  50 +++
 tests/competitor-monitor/tracer4-xiaofeng.test.ts  |  49 +++
 tests/mcp/features/competitor-monitor.md           |  15 +-
 web/src/api/operations-client.ts                   |  15 +
 web/src/api/operations-types.ts                    |  66 +++
 web/src/pages/operations/RunDetailPage.tsx         |  98 ++++-
 web/src/pages/operations/TodayOpsPage.tsx          |   4 +-
 67 files changed, 5859 insertions(+), 365 deletions(-)

~~~


<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

- **本地时间**：`2026-07-24 22:13`
- **handoff_tier**：`fast`
- **session_prompt**：`你直接强制结束`
- **hook_note**：`已检测收尾关键词（tier=fast）。 已执行 git add -A 并提交。`
- **head_short**：`56643cf`
- **conversation_id**：`(空)`

**git_digest_excerpt**

```text
#### `git status -sb`

```text
## main...origin/main [ahead 8]
```

#### 自上一 Session 起的新提交（`84cf3f7…→56643cf`）

```text
56643cf chore: sync handoff files
bca977a chore: 会话收尾 2026-07-24 14:13
```

#### 上述提交的累计 `diff --stat`

```text
AGENT_TASK_PROTOCOL.md                             | 28 ++++++++++++++++++++++
 HANDOFF.json                                       |  8 +++----
 .../Live Blockers and Solutions 2026-07-24.md      | 19 +++++++++++++++
 reports/competitor-monitor/latest.html             |  4 ++--
 scripts/_inspect-compass-bundle.ts                 | 25 -------------------
 5 files changed, 53 insertions(+), 31 deletions(-)
```
```

<!-- harness:auto:end -->

