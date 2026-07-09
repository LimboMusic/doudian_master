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
- **2026-06-23T22:49:52+08:00** · `94686e1` · chore: 会话收尾 2026-06-23 14:49
- **2026-06-23T22:49:53+08:00** · `ff7b7ae` · chore: handoff (cursor hook)
- **2026-06-30T00:58:01+08:00** · `2910aa3` · feat(edit-draft-goods): batch mode from 晓风 move list with retry and publish
- **2026-07-09T19:16:36+08:00** · `d17f1f3` · feat(edit-draft-goods): save draft by default and harden edit flow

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

---

#### `94686e1` · 2026-06-23 22:49:52 +0800 · chore: 会话收尾 2026-06-23 14:49

_medium + stat_

~~~text
commit 94686e1ac9ffdf5e1ea1129d76cb3950e9a6c890
Author: Cursor Hook <hook@local>
Date:   Tue Jun 23 22:49:52 2026 +0800

    chore: 会话收尾 2026-06-23 14:49
    
    连好了

 .claude/skills/doudian-draft-edit/SKILL.md         | 240 +++++++++++++++------
 HANDOFF.json                                       |  12 +-
 README.md                                          |   3 +
 scripts/set-coupon-goods.ts                        | 174 +++++++++++++++
 ...limit-sale-coupon.ts => set-direct-discount.ts} | 138 ++++++------
 scripts/xf-probe-move-list.ts                      | 227 +++++++++++++++++++
 src/features/edit-draft-goods/README.md            |  45 ++++
 src/features/edit-draft-goods/index.ts             | 171 +++++++++++++++
 src/features/edit-draft-goods/ui-pipeline.ts       |  75 +++++++
 src/features/index.ts                              |   6 +
 src/features/set-coupon-goods/README.md            |  45 ++++
 src/features/set-coupon-goods/index.ts             | 188 ++++++++++++++++
 src/features/set-coupon-goods/ui-pipeline.ts       |  75 +++++++
 src/features/set-direct-discount/README.md         |  39 ++++
 src/features/set-direct-discount/index.ts          | 204 ++++++++++++++++++
 src/features/set-direct-discount/ui-pipeline.ts    |  87 ++++++++
 tests/mcp/features/edit-draft-goods.md             |  54 +++++
 tests/mcp/features/set-coupon-goods.md             |  54 +++++
 tests/mcp/features/set-direct-discount.md          |  48 +++++
 .../components/features/EditDraftGoodsProgress.tsx | 130 +++++++++++
 .../components/features/SetCouponGoodsProgress.tsx | 127 +++++++++++
 .../features/SetDirectDiscountProgress.tsx         | 127 +++++++++++
 web/src/lib/feature-routes.ts                      |   9 +
 web/src/lib/parse-job-steps.ts                     | 218 +++++++++++++++++++
 web/src/pages/FeatureDetailPage.tsx                |  99 ++++++++-
 25 files changed, 2456 insertions(+), 139 deletions(-)

~~~

---

#### `ff7b7ae` · 2026-06-23 22:49:53 +0800 · chore: handoff (cursor hook)

_medium + stat_

~~~text
commit ff7b7ae5056ac71df53869f3f1ab97d160948662
Author: Cursor Hook <hook@local>
Date:   Tue Jun 23 22:49:53 2026 +0800

    chore: handoff (cursor hook)

 AGENT_TASK_PROTOCOL.md | 58 +++++++++++++++++++++++++++++---------------------
 HANDOFF.json           | 48 +++++++++++++++++++++++++----------------
 2 files changed, 64 insertions(+), 42 deletions(-)

~~~

---

#### `2910aa3` · 2026-06-30 00:58:01 +0800 · feat(edit-draft-goods): batch mode from 晓风 move list with retry and publish

_medium + stat_

~~~text
commit 2910aa3b04b6e63ea724d8b5ec18dd03c0a2e138
Author: Cursor Hook <hook@local>
Date:   Tue Jun 30 00:58:01 2026 +0800

    feat(edit-draft-goods): batch mode from 晓风 move list with retry and publish
    
    Auto-fetch draft product IDs from 晓风 move list when no IDs are set,
    track done/retries/failed in .data/edit-draft-state.json, add age-14+
    step, and switch from save-draft to publish; web console shows batch snapshot
    and per-item results.
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .env.example                                       |   6 +-
 README.md                                          |   2 +-
 .../changes/edit-draft-goods-batch/.openspec.yaml  |   2 +
 openspec/changes/edit-draft-goods-batch/design.md  |  82 ++++++++
 .../changes/edit-draft-goods-batch/proposal.md     |  44 ++++
 .../specs/batch-edit-orchestrator/spec.md          |  23 +++
 .../specs/batch-edit-web-progress/spec.md          |  23 +++
 .../specs/draft-state-tracker/spec.md              |  27 +++
 .../specs/move-list-fetcher/spec.md                |  20 ++
 openspec/changes/edit-draft-goods-batch/tasks.md   |  39 ++++
 src/features/edit-draft-goods/README.md            |  40 +++-
 src/features/edit-draft-goods/index.ts             | 228 +++++++++++++++++++--
 src/features/edit-draft-goods/move-list-fetcher.ts | 150 ++++++++++++++
 src/features/edit-draft-goods/state.ts             |  73 +++++++
 src/features/edit-draft-goods/ui-pipeline.ts       |  31 ++-
 tests/mcp/contracts/features-mcp-registry.ts       |  21 ++
 tests/mcp/features/edit-draft-goods.md             |  28 ++-
 .../components/features/EditDraftGoodsProgress.tsx |  70 ++++++-
 web/src/lib/parse-job-steps.ts                     |  35 +++-
 19 files changed, 901 insertions(+), 43 deletions(-)

~~~

---

#### `d17f1f3` · 2026-07-09 19:16:36 +0800 · feat(edit-draft-goods): save draft by default and harden edit flow

_medium + stat_

~~~text
commit d17f1f3ee558d191c3844f577a9d274a72bb1148
Author: Cursor Hook <hook@local>
Date:   Thu Jul 9 19:16:36 2026 +0800

    feat(edit-draft-goods): save draft by default and harden edit flow
    
    Default to saving drafts unless EDIT_DRAFT_PUBLISH=1; dismiss ecom-guide
    overlays that block clicks; make the age step best-effort. Add xf-enter script
    for 晓风 re-auth via service market and document runbooks in skills. Also add
    optional Scrapling probe tooling and a competitor-monitor sales parser.
    
    Co-authored-by: Cursor <cursoragent@cursor.com>

 .claude/skills/doudian-draft-edit/SKILL.md   |  21 ++
 .claude/skills/xiaofeng-uploader/SKILL.md    |   1 +
 .cursor/mcp.json                             |  14 ++
 HANDOFF.json                                 |   8 +-
 README.md                                    |  29 +++
 package.json                                 |   1 +
 requirements-scrapling.txt                   |   1 +
 scripts/probe-douyin-sales.mjs               | 165 ++++++++++++++
 scripts/probe-shop-nav.mjs                   | 329 +++++++++++++++++++++++++++
 scripts/scrapling-mcp.ps1                    |  12 +
 scripts/scrapling-probe.ps1                  |  13 ++
 scripts/scrapling_probe.py                   | 134 +++++++++++
 scripts/xf-enter-and-list-drafts.ts          | 161 +++++++++++++
 src/features/competitor-monitor/parser.ts    |  74 ++++++
 src/features/edit-draft-goods/index.ts       | 134 ++++++++---
 src/features/edit-draft-goods/ui-pipeline.ts |   7 +-
 16 files changed, 1064 insertions(+), 40 deletions(-)

~~~


<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

- **本地时间**：`2026-06-23 22:49`
- **handoff_tier**：`fast`
- **session_prompt**：`连好了`
- **hook_note**：`已检测收尾关键词（tier=fast）。 已执行 git add -A 并提交。`
- **head_short**：`1a416b0`
- **conversation_id**：`(空)`

**git_digest_excerpt**

```text
#### `git status -sb`

```text
## main...origin/main [ahead 16]
```

#### 自上一 Session 起的新提交（`285f4ac…→1a416b0`）

```text
1a416b0 chore: sync handoff files
94686e1 chore: 会话收尾 2026-06-23 14:49
```

#### 上述提交的累计 `diff --stat`

```text
.claude/skills/doudian-draft-edit/SKILL.md         | 240 +++++++++++++++------
 AGENT_TASK_PROTOCOL.md                             |  49 +++++
 HANDOFF.json                                       |  12 +-
 README.md                                          |   3 +
 scripts/set-coupon-goods.ts                        | 174 +++++++++++++++
 ...limit-sale-coupon.ts => set-direct-discount.ts} | 138 ++++++------
 scripts/xf-probe-move-list.ts                      | 227 +++++++++++++++++++
 src/features/edit-draft-goods/README.md            |  45 ++++
 src/features/edit-draft-goods/index.ts             | 171 +++++++++++++++
 src/features/edit-draft-goods/ui-pipeline.ts       |  75 +++++++
 src/features/index.ts                              |   6 +
 src/features/set-coupon-goods/README.md            |  45 ++++
 src/features/set-coupon-goods/index.ts             | 188 ++++++++++++++++
 src/features/set-coupon-goods/ui-pipeline.ts       |  75 +++++++
 src/features/set-direct-discount/README.md         |  39 ++++
 src/features/set-direct-discount/index.ts          | 204 ++++++++++++++++++
 src/features/set-direct-discount/ui-pipeline.ts    |  87 ++++++++
 tests/mcp/features/edit-draft-goods.md             |  54 +++++
 tests/mcp/features/set-coupon-goods.md             |  54 +++++
 tests/mcp/features/set-direct-discount.md          |  48 +++++
 .../components/features/EditDraftGoodsProgress.tsx | 130 +++++++++++
 .../components/features/SetCouponGoodsProgress.tsx | 127 +++++++++++
 .../features/SetDirectDiscountProgress.tsx         | 127 +++++++++++
 web/src/lib/feature-routes.ts                      |   9 +
 web/src/lib/parse-job-steps.ts                     | 218 +++++++++++++++++++
 web/src/pages/FeatureDetailPage.tsx                |  99 ++++++++-
 26 files changed, 2505 insertions(+), 139 deletions(-)
```
```

<!-- harness:auto:end -->

