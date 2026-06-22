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
- **2026-06-22T12:01:29+08:00** · `bfd38c1` · chore: handoff (cursor hook)
- **2026-06-22T13:08:58+08:00** · `6a0fdbe` · @ feat(xiaofeng): 批量加草稿箱半自动脚本 + 晓风自动化 skill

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

---

#### `bfd38c1` · 2026-06-22 12:01:29 +0800 · chore: handoff (cursor hook)

_medium + stat_

~~~text
commit bfd38c1bf71b596b05341ba3ef6ea13f9124529e
Author: Cursor Hook <hook@local>
Date:   Mon Jun 22 12:01:29 2026 +0800

    chore: handoff (cursor hook)

 AGENT_TASK_PROTOCOL.md | 115 ++++++++++++++++++++++++++++++++++++++++++++++++-
 HANDOFF.json           |  52 +++++++++++++++++++---
 2 files changed, 160 insertions(+), 7 deletions(-)

~~~

---

#### `6a0fdbe` · 2026-06-22 13:08:58 +0800 · @ feat(xiaofeng): 批量加草稿箱半自动脚本 + 晓风自动化 skill

_medium + stat_

~~~text
commit 6a0fdbe9bb1379ab385587c6979b654d6dcc614a
Author: Cursor Hook <hook@local>
Date:   Mon Jun 22 13:08:58 2026 +0800

    @
    feat(xiaofeng): 批量加草稿箱半自动脚本 + 晓风自动化 skill
    
    - scripts/xf-draft-bulk.ts: 半自动 v1。系统 Edge profile 启动，自动筛选
      玩具>公仔玩偶娃娃 + 密文面单抖音 + 代发价15元以下 + 全选，停住等人工点铺货。
    - scripts/xf-probe-draft.ts: 晓风探路脚本（逐 frame dump DOM）。
    - .claude/skills/xiaofeng-uploader: 沉淀晓风自动化经验（运行环境/iframe拓扑/
      选择器坑/完整铺货管线），供后续晓风脚本复用。
    
    Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>
    @

 .claude/skills/xiaofeng-uploader/SKILL.md |  71 +++++++++
 scripts/xf-draft-bulk.ts                  | 249 ++++++++++++++++++++++++++++++
 scripts/xf-probe-draft.ts                 |  20 +--
 3 files changed, 328 insertions(+), 12 deletions(-)

~~~


<!-- harness:commit-detail:end -->

---

## 最后一次收尾（自动生成）

由 **npm run harness:end** 或收尾关键词触发；禁用本节：`harness/harness.env` 中 `HARNESS_SKIP_PROTOCOL_SYNC=1`。

<!-- harness:auto:start -->

- **本地时间**：`2026-06-22 12:01`
- **handoff_tier**：`fast`
- **session_prompt**：`连好了`
- **hook_note**：`已检测收尾关键词（tier=fast）。 已执行 git add -A 并提交。`
- **head_short**：`37be228`
- **conversation_id**：`(空)`

**git_digest_excerpt**

```text
#### `git status -sb`

```text
## main...origin/main [ahead 6]
```

#### 自上一 Session 起的新提交（`b0d07b3…→37be228`）

```text
37be228 chore: sync handoff files
9f82103 chore: 会话收尾 2026-06-22 04:01
0534c06 chore: sync handoff files
936cc19 chore: agent turn handoff (stop hook)
c9c1b0e chore: sync handoff files
d22b2a7 chore: 会话收尾 2026-06-21 15:42
1c25b40 chore: sync handoff files
3105f98 refactor(docs,mobile): modules under human/code only; richer step XML logs
2f1f034 chore: sync handoff files
1a0861b docs(harness): split standards into code vs human paths
2124fe7 chore: sync handoff files
d0bcc32 feat(mobile): Appium 抖音商城演示与每步 hierarchy 落盘
8c34afa chore: sync handoff files
123afb8 feat(harness,docs): skill mirror, hook markdown docs, and skill framework docs
5668d3b chore: sync handoff files
dce6177 feat: storage watch autosave and commit-msg gate for stop hook
01d40d5 chore: sync handoff files
4e22a91 feat: MCP-first tests, feature README sync, xf and web UI updates
fd7d3fa chore: agent turn handoff (stop hook)
5e46941 chore: handoff (cursor hook)
210dc91 chore: 会话收尾 2026-05-11 07:42
b5f3fd5 chore: agent turn handoff (stop hook)
a45780c chore: agent turn handoff (stop hook)
daaecbc chore: agent turn handoff (stop hook)
129931c chore: agent turn handoff (stop hook)
48c8a1d chore: agent turn handoff (stop hook)
d81108a chore: agent turn handoff (stop hook)
46a51c8 chore: agent turn handoff (stop hook)
c82613d chore: agent turn handoff (stop hook)
ff459db chore: agent turn handoff (stop hook)
7da201c chore: agent turn handoff (stop hook)
4ce03c9 chore: agent turn handoff (stop hook)
f1add62 chore: agent turn handoff (stop hook)
7c252cf chore: agent turn handoff (stop hook)
36bc05b chore: agent turn handoff (stop hook)
52976f6 chore: agent turn handoff (stop hook)
dfdd038 chore: agent turn handoff (stop hook)
3e7bce0 chore: agent turn handoff (stop hook)
523ad73 chore: agent turn handoff (stop hook)
b345b99 chore: agent turn handoff (stop hook)
da40290 chore: agent turn handoff (stop hook)
e69881f chore: agent turn handoff (stop hook)
e4cfcea chore: agent turn handoff (stop hook)
5069534 chore: agent turn handoff (stop hook)
d4ee18c chore: agent turn handoff (stop hook)
f40e8e3 chore: agent turn handoff (stop hook)
082173f chore: agent turn handoff (stop hook)
70c6295 chore: agent turn handoff (stop hook)
4bf7eba chore: agent turn handoff (stop hook)
70925ce chore: agent turn handoff (stop hook)
ac1eef1 chore: agent turn handoff (stop hook)
affe0ce chore: agent turn handoff (stop hook)
3d69ac6 chore: agent turn handoff (stop hook)
419b7dc chore: sync handoff files
730b22a docs: add harness-session-framework skill and evaluation documentation
6cf18b2 chore: sync handoff files
211edd3 docs: remove CODING_STANDARDS.md in favor of split docs/
6cdbdde chore: sync handoff files
ef40f88 docs: add human-readable summary to coding standards commit
59282ad chore: sync handoff files
755a155 docs: add coding standards and automatic reminder hook
ee8a909 chore: sync handoff files
807aef2 feat(cli,web): feature run history and admin UI improvements
cf7c700 chore: sync handoff files
c5c7b9c feat(config,session,login): auto-login support and env loading fixes
5bab98a chore: sync handoff files
5274cdb feat(tests,login): Playwright E2E tests and password login module
7067a4c chore: sync handoff files
859a2ef feat(harness,web): hook trigger summaries and provenance UI
79fece6 chore: sync handoff files
8b4e182 feat(web): Tailwind admin shell, shadcn UI, router pages
168c914 chore: sync handoff files
8b8026c feat: hook usage tracking wrapper and dashboard charts
e11fe76 chore: sync handoff files
b9a2656 feat(harness): optional stop-triggered code review followup
8e82922 chore: sync handoff files
bf18e9b feat: web console, API server, feige & xf features
ea19d5a chore: sync handoff files
da16676 feat(harness): commit-detail sessions in AGENT_TASK_PROTOCOL
eb5800e chore: sync handoff files
01d63fb feat: smoke and session-verify features, MCP login workflow rule
6e03530 chore: sync handoff files
aa6c1f9 feat(harness): sync protocol intent from assistant reply and user phrases
906cd93 chore: sync handoff files
6ea8d01 refactor(harness): task protocol as Markdown + commit log on post-commit
148b6bb fix(harness): resolve repo root with git when hooks omit workspace_roots
```

#### 上述提交的累计 `diff --stat`

```text
.DS_Store                                          |  Bin 0 -> 6148 bytes
 .claude/commands/opsx/apply.md                     |  155 +
 .claud
```

<!-- harness:auto:end -->

