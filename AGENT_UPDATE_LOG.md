# 更新记录

- **每次本地 `git commit` 成功后**：由 **`.githooks/post-commit`** 追加一条（需在本仓库执行过一次 `npm run setup:hooks`，将 `core.hooksPath` 指向 `.githooks`）。若 **`AGENT_SESSION_LOG.md`** 也有变更，会与 **`AGENT_UPDATE_LOG.md`** 一并纳入随后的 `chore: sync log files` 提交。
- **未产生提交时**（例如无变更、非 git 仓库、commit 失败）：仍可能由 Cursor Hook **`harness/hooks/prompt-session-end.mjs`** 在收尾提示词触发时追加说明性记录。说明见 [`harness/README.md`](./harness/README.md)。
- **Session 级别摘要**：见 **`AGENT_SESSION_LOG.md`**；**机读交接**见 **`HANDOFF.json`**（与 Session 日志同次收尾写入；新开 Agent 时由 `sessionStart` Hook 注入上下文）。
- **Windows / macOS**：需安装 **Git** 与 **Node.js**（`git`、`node` 在 PATH 中）。`.githooks/post-commit` 与 `harness/**/*.mjs` 使用 **LF 行尾**（见 `.gitattributes`），避免 Windows 下 shell 解析错误。

## 2026-05-08 07:38:10

- **触发**: 提示词收尾关键词自动归档
- **原话**: 完成
- **提交**: `d74a911`
- **说明**: 已执行 git add -A 并提交。

## 2026-05-08 15:55:52

<!-- commit fe6382e9e083b33e7a2828a6a4dd319d9c7f76c8 -->
- **来源**: `git post-commit`
- **提交**: `fe6382e`
- **说明**: feat: git post-commit 自动维护 UPDATE_LOG
- **正文**: - .githooks/post-commit + scripts/update-log-append-commit.mjs\n- npm run setup:hooks 配置 core.hooksPath\n- Cursor 收尾 Hook 成功提交后不再重复写日志\n- 同步提交后自动 chore: sync UPDATE_LOG（跳过该条的日志）  Co-authored-by: Cursor <cursoragent@cursor.com>


## 2026-05-08 16:01:29

<!-- commit c1d4d5bcf2053fe47516bbf0898a1b2613c184ff -->
- **来源**: `git post-commit`
- **提交**: `c1d4d5b`
- **说明**: feat: SESSION_LOG 会话摘要与 Hook/post-commit 联动
- **正文**: - 收尾时追加 SESSION_LOG（git 摘要、TODOLIST、conversation_id）- .data/session-log-anchor 记录 HEAD 供跨 Session diff- post-commit 同步 UPDATE_LOG + SESSION_LOG；扩展跳过 chore: sync log files 记条 Co-authored-by: Cursor <cursoragent@cursor.com>


## 2026-05-08 16:05:33

<!-- commit c965a1cb27035dfc98ea34b51bd0edaa783ec33f -->
- **来源**: `git post-commit`
- **提交**: `c965a1c`
- **说明**: chore: post-commit 跨平台（Node 入口 + LF gitattributes）
- **正文**: - scripts/run-post-commit.mjs 替代 shell 中冗长逻辑 - .gitattributes 保证 hook 为 LF - 文档与 package.json 补充 Win/Mac 说明 Co-authored-by: Cursor <cursoragent@cursor.com>


## 2026-05-08 16:10:50

<!-- commit 5d31d53d7840a7a73fd853c6d4f264eb86513bdb -->
- **来源**: `git post-commit`
- **提交**: `5d31d53`
- **说明**: feat(agent-harness): HANDOFF.json + sessionStart 注入
- **正文**: - 收尾时写入结构化 HANDOFF.json（git/TODOLIST/改动路径） - sessionStart 注入 HANDOFF 全文（有长度上限） - handoff 与 SESSION_LOG 同次 commit；post-commit 同步 HANDOFF Co-authored-by: Cursor <cursoragent@cursor.com>


## 2026-05-08 16:13:08

<!-- commit 6033493183656abe55edd39ac6630483321c3ecb -->
- **来源**: `git post-commit`
- **提交**: `6033493`
- **说明**: refactor: 集中 harness/ 目录并新增 harness/README.md
- **正文**: - Cursor/Git 脚本迁至 harness/hooks 与 harness/git - .cursor 仅保留 hooks.json；scripts/ 留 .gitkeep - SESSION_LOG / UPDATE_LOG / TODOLIST 更新链接与说明 Co-authored-by: Cursor <cursoragent@cursor.com>


## 2026-05-08 16:20:36

<!-- commit b93d14a7682e9a4018eafbba3e0e7d9bd5ded9ba -->
- **来源**: `git post-commit`
- **提交**: `b93d14a`
- **说明**: refactor: Harness 产物统一 AGENT_ 前缀
- **正文**: - AGENT_SESSION_LOG.md / AGENT_UPDATE_LOG.md / AGENT_TODOLIST.md - HANDOFF.json 保持原名；脚本与 harness/README 已对齐 - .gitattributes 增加 AGENT_*.md LF Co-authored-by: Cursor <cursoragent@cursor.com>


## 2026-05-08 16:37:35

<!-- commit ca374446c2a23ad92fdfb40ae1c60a883b542098 -->
- **来源**: `git post-commit`
- **提交**: `ca37444`
- **说明**: chore: 会话收尾 2026-05-08 08:37
- **正文**: 完成


## 2026-05-08 16:37:37

<!-- commit 30fca3c7cd62b2d988d68e179597f30c14a155ef -->
- **来源**: `git post-commit`
- **提交**: `30fca3c`
- **说明**: chore: handoff & session log (cursor hook)


## 2026-05-08 21:01:13

<!-- commit 3ddfa7f69e1c276a052a2de89f15982a7911374e -->
- **来源**: `git post-commit`
- **提交**: `3ddfa7f`
- **说明**: feat(harness): add verification evidence gate and auto reasoning-mode switch
- **正文**: Add verifiable build evidence and an optional end-of-turn followup that switches reasoning frameworks when the user is stuck. Co-authored-by: Cursor <cursoragent@cursor.com>

