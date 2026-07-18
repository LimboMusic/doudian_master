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


<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

- **本地时间**：`2026-07-17 01:23`
- **handoff_tier**：`fast`
- **session_prompt**：`继续决策 结束了吗，1`
- **hook_note**：`已检测收尾关键词（tier=fast）。 已执行 git add -A 并提交。`
- **head_short**：`adf589e`
- **conversation_id**：`(空)`

**git_digest_excerpt**

```text
#### `git status -sb`

```text
## main...origin/main [ahead 25]
```

#### 自上一 Session 起的新提交（`6cef64b…→adf589e`）

```text
adf589e chore: sync handoff files
4e93128 chore: 会话收尾 2026-07-16 17:23
a4753f3 chore: sync handoff files
d17f1f3 feat(edit-draft-goods): save draft by default and harden edit flow
d0a18ee chore: sync handoff files
52c6373 chore: sync handoff files
2910aa3 feat(edit-draft-goods): batch mode from 晓风 move list with retry and publish
```

#### 上述提交的累计 `diff --stat`

```text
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
 .claude/skills/doudian-draft-edit/SKILL.md         |  21 +
 .claude/skills/xiaofeng-uploader/SKILL.md          |   1 +
 .codex/hooks.json                                  | 101 +++
 .cursor/hooks.json                                 |   5 +
 .cursor/mcp.json                                   |  14 +
 .env.example                                       |   6 +-
 .serena/project.yml                                |  87 ++-
 AGENT_TASK_PROTOCOL.md                             | 250 +++-----
 HANDOFF.json                                       |  12 +-
 README.md                                          |  31 +-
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
 .../design.md          
```

<!-- harness:auto:end -->

