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

- **2026-06-22T12:01:25+08:00** · `9f82103` · chore: 会话收尾 2026-06-22 04:01

<!-- harness:commit-log:end -->

---

## 提交改动明细（自动生成 · commit session）

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：`git show` 的提交说明 + **--stat**）。需要 **完整 unified diff** 时：提交前设置环境变量 `HARNESS_COMMIT_PROTOCOL_PATCH=1`。禁用本节（仍保留单行「提交记录」）：`HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1`。

<!-- harness:commit-detail:start -->

#### `9f82103` · 2026-06-22 12:01:25 +0800 · chore: 会话收尾 2026-06-22 04:01

_medium + stat_

~~~text
commit 9f82103a2e46a574db46df637dee9116fa1ad460
Author: Cursor Hook <hook@local>
Date:   Mon Jun 22 12:01:25 2026 +0800

    chore: 会话收尾 2026-06-22 04:01
    
    连好了

 .claude/commands/opsx/apply.md                     |  155 +++
 .claude/commands/opsx/archive.md                   |  160 +++
 .claude/commands/opsx/explore.md                   |  172 ++++
 .claude/commands/opsx/propose.md                   |  107 ++
 .claude/commands/opsx/sync.md                      |  143 +++
 .claude/skills/openspec-apply-change/SKILL.md      |  159 +++
 .claude/skills/openspec-archive-change/SKILL.md    |  117 +++
 .claude/skills/openspec-explore/SKILL.md           |  287 ++++++
 .claude/skills/openspec-propose/SKILL.md           |  111 +++
 .claude/skills/openspec-sync-specs/SKILL.md        |  147 +++
 .cursor/commands/opsx-apply.md                     |  155 +++
 .cursor/commands/opsx-archive.md                   |  160 +++
 .cursor/commands/opsx-explore.md                   |  172 ++++
 .cursor/commands/opsx-propose.md                   |  107 ++
 .cursor/commands/opsx-sync.md                      |  143 +++
 .cursor/skills/openspec-apply-change/SKILL.md      |  159 +++
 .cursor/skills/openspec-archive-change/SKILL.md    |  117 +++
 .cursor/skills/openspec-explore/SKILL.md           |  287 ++++++
 .cursor/skills/openspec-propose/SKILL.md           |  111 +++
 .cursor/skills/openspec-sync-specs/SKILL.md        |  147 +++
 .gitignore                                         |    6 +
 AGENT_TASK_PROTOCOL.md                             | 1033 --------------------
 AGENT_TODOLIST.md                                  |   70 --
 HANDOFF.json                                       |   12 +-
 obsidian-kb/.obsidian/app.json                     |    1 +
 obsidian-kb/.obsidian/appearance.json              |    1 +
 obsidian-kb/.obsidian/community-plugins.json       |    1 +
 obsidian-kb/.obsidian/core-plugins.json            |   21 +
 .../xf-ali-find-low-goods/OpenSpec/Change Log.md   |    7 +
 .../Features/xf-ali-find-low-goods/README.md       |   35 +
 .../Features/xf-ali-find-low-goods/Run Log.md      |   10 +
 obsidian-kb/Platform/Code Standards.md             |   24 +
 obsidian-kb/Platform/Harness.md                    |   26 +
 obsidian-kb/Platform/OpenSpec.md                   |   65 ++
 obsidian-kb/Platform/Repo Layout.md                |   44 +
 obsidian-kb/README.md                              |   11 +
 obsidian-kb/_HOME.md                               |   43 +
 .../_Templates/Feature/OpenSpec/Change Log.md      |    7 +
 obsidian-kb/_Templates/Feature/README.md           |   27 +
 obsidian-kb/_Templates/Feature/Run Log.md          |   11 +
 openspec/changes/archive/.gitkeep                  |    0
 openspec/config.yaml                               |   83 ++
 openspec/specs/.gitkeep                            |    0
 scripts/xf-probe-draft.ts                          |  184 ++++
 src/features/xf-ali-find-low-goods/index.ts        |    4 +-
 45 files changed, 3731 insertions(+), 1111 deletions(-)

~~~


<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

_尚无收尾记录。_

<!-- harness:auto:end -->

