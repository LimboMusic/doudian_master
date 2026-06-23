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



- **2026-06-23T12:01:30+08:00** · `d2d6a3a` · chore: 会话收尾 2026-06-23 04:01
- **2026-06-23T12:01:31+08:00** · `1b95567` · chore: handoff (cursor hook)

<!-- harness:commit-log:end -->

---

## 提交改动明细（自动生成 · commit session）

每次 **git commit** 后在下方追加一块 **可读改动会话**（默认：`git show` 的提交说明 + **--stat**）。需要 **完整 unified diff** 时：提交前设置环境变量 `HARNESS_COMMIT_PROTOCOL_PATCH=1`。禁用本节（仍保留单行「提交记录」）：`HARNESS_SKIP_COMMIT_PROTOCOL_DETAIL=1`。

<!-- harness:commit-detail:start -->



#### `d2d6a3a` · 2026-06-23 12:01:30 +0800 · chore: 会话收尾 2026-06-23 04:01

_medium + stat_

~~~text
commit d2d6a3a5d78d81ccffa78e7308fbfc6b43c64d1b
Author: Cursor Hook <hook@local>
Date:   Tue Jun 23 12:01:30 2026 +0800

    chore: 会话收尾 2026-06-23 04:01
    
    已经加载完成

 .claude/skills/doudian-draft-edit/SKILL.md   | 297 ++++++++++++++++
 AGENT_TASK_PROTOCOL.md                       | 299 ----------------
 HANDOFF.json                                 |  12 +-
 scripts/set-limit-sale-coupon.ts             | 196 +++++++++++
 src/cli.ts                                   |  18 +-
 src/features/login/README.md                 |   1 +
 src/features/types.ts                        |   7 +
 src/features/xf-ali-find-low-goods/README.md |   3 +-
 src/features/xf-ali-find-low-goods/index.ts  | 495 +++++++++++----------------
 tests/mcp/features/login.md                  |   1 +
 tests/mcp/features/xf-ali-find-low-goods.md  |   3 +-
 11 files changed, 722 insertions(+), 610 deletions(-)

~~~

---

#### `1b95567` · 2026-06-23 12:01:31 +0800 · chore: handoff (cursor hook)

_medium + stat_

~~~text
commit 1b9556785f318fb4614ac0759ed1cef5174b662e
Author: Cursor Hook <hook@local>
Date:   Tue Jun 23 12:01:31 2026 +0800

    chore: handoff (cursor hook)

 AGENT_TASK_PROTOCOL.md |  46 ++-
 HANDOFF.json           | 922 +------------------------------------------------
 2 files changed, 57 insertions(+), 911 deletions(-)

~~~


<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

- **本地时间**：`2026-06-23 12:01`
- **handoff_tier**：`fast`
- **session_prompt**：`已经加载完成`
- **hook_note**：`已检测收尾关键词（tier=fast）。 已执行 git add -A 并提交。`
- **head_short**：`e01382e`
- **conversation_id**：`(空)`

**git_digest_excerpt**

```text
#### `git status -sb`

```text
## main...origin/main [ahead 12]
```

#### 自上一 Session 起的新提交（`d7fa0be…→e01382e`）

```text
e01382e chore: sync handoff files
d2d6a3a chore: 会话收尾 2026-06-23 04:01
7fe9f68 chore: sync handoff files
6a0fdbe @ feat(xiaofeng): 批量加草稿箱半自动脚本 + 晓风自动化 skill
```

#### 上述提交的累计 `diff --stat`

```text
.claude/skills/doudian-draft-edit/SKILL.md   | 297 ++++++++++++++++
 .claude/skills/xiaofeng-uploader/SKILL.md    |  71 ++++
 AGENT_TASK_PROTOCOL.md                       | 211 ++----------
 HANDOFF.json                                 |  12 +-
 scripts/set-limit-sale-coupon.ts             | 196 +++++++++++
 scripts/xf-draft-bulk.ts                     | 249 ++++++++++++++
 scripts/xf-probe-draft.ts                    |  20 +-
 src/cli.ts                                   |  18 +-
 src/features/login/README.md                 |   1 +
 src/features/types.ts                        |   7 +
 src/features/xf-ali-find-low-goods/README.md |   3 +-
 src/features/xf-ali-find-low-goods/index.ts  | 495 +++++++++++----------------
 tests/mcp/features/login.md                  |   1 +
 tests/mcp/features/xf-ali-find-low-goods.md  |   3 +-
 14 files changed, 1070 insertions(+), 514 deletions(-)
```
```

<!-- harness:auto:end -->

