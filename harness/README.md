# Agent Harness（会话交接与 Git 日志）

本目录集中存放 **Cursor Agent 会话收尾、机读交接、Git 提交后写日志** 相关脚本；业务自动化代码仍在 `src/` 等目录，与此分离。

## 目录结构

| 路径 | 作用 |
|------|------|
| **`hooks/prompt-session-end.mjs`** | Cursor **`beforeSubmitPrompt`**：收尾词触发 → 可选 **`AGENT_TODOLIST.md`** 行勾选、`git commit`、写 `HANDOFF.json` / `AGENT_SESSION_LOG.md`、更新 `.data/session-log-anchor`。 |
| **`hooks/session-start-context.mjs`** | Cursor **`sessionStart`**：新 Composer 会话注入 `HANDOFF.json` 全文（`additional_context`，有长度上限）。 |
| **`git/run-post-commit.mjs`** | Git **`post-commit`** 入口（纯 Node，Win / Mac 一致）：调用下方脚本，并在 `AGENT_UPDATE_LOG.md` / `AGENT_SESSION_LOG.md` / `HANDOFF.json` 有变更时执行 `chore: sync log files`。 |
| **`git/update-log-append-commit.mjs`** | 每次 commit 后向 **`AGENT_UPDATE_LOG.md`** 追加一条；跳过 `chore: sync log files` 等同步类提交，避免重复记条。 |

仓库根目录仍保留（Cursor / Git 约定）：

- **`.cursor/hooks.json`** — 仅配置 `command: node harness/hooks/...`，不存放长脚本。
- **`.githooks/post-commit`** — 一行 `exec node .../harness/git/run-post-commit.mjs`。

根目录 **数据与产物**（非本目录内文件）：

| 文件 | 说明 |
|------|------|
| `HANDOFF.json` | 结构化交接（HEAD、锚点、TODOLIST、改动路径、`next_suggested` 等）。 |
| `AGENT_SESSION_LOG.md` | 人类可读的 Session 结束小节 + git 摘要。 |
| `AGENT_UPDATE_LOG.md` | 与「每一次 commit」对齐的更新记录。 |
| `AGENT_TODOLIST.md` | 可选；收尾提示中含 `1.1` 等序号时可自动勾选。 |
| `.data/session-log-anchor` | 本地锚点（通常 gitignore），用于「自上一 Session」的 diff 范围。 |

根目录下 **`AGENT_*.md`** 为 Harness 人类可读/任务产物，便于与业务文档区分；**`HANDOFF.json`** 仍为机读交接（无前缀）。

## 依赖与环境

- **Node.js** ≥ 20（与 `package.json` 的 `engines` 一致）。
- **Git**，且 `git`、`node` 在 **PATH**（Windows / macOS 均需）。
- Shell 脚本使用 **LF** 行尾（见仓库 `.gitattributes`），避免 Windows 下 hook 无法执行。

## 一次性配置

在仓库根目录执行：

```bash
npm run setup:hooks
```

将 `core.hooksPath` 指向 `.githooks`。**新 clone 的仓库都要执行一次。**

## 工作流程概览

### 1. 用户结束 Session（Agent 聊天）

在输入框发送**收尾用语**（可在 `SESSION_END_PHRASES` 中配置，如：`完成`、`commit`、`好了` 等）。

- 可选：同一条消息里带 **`1.1`** 等与 `AGENT_TODOLIST.md` 表格一致的序号，自动勾选对应行。
- 若有未提交变更：执行 `git add -A` 与 `git commit`（成功时 **`AGENT_UPDATE_LOG.md` 由 post-commit 链追加**，不在本脚本里重复写）。
- 写入 **`HANDOFF.json`**、追加 **`AGENT_SESSION_LOG.md`**，并尽量提交：`chore: handoff & session log (cursor hook)`。
- 更新 **`.data/session-log-anchor`** 为最终 `HEAD`。

### 2. 任意 `git commit`

触发 **`post-commit`** → `harness/git/run-post-commit.mjs` → 更新 `AGENT_UPDATE_LOG.md`；若日志类文件仍有未提交修改，再自动 **`chore: sync log files`**（带 `SKIP_UPDATE_LOG=1`）。

### 3. 新开 Agent 会话

**`sessionStart`** 运行 `harness/hooks/session-start-context.mjs`，把 **`HANDOFF.json`** 注入上下文，便于接续上一段任务。

## 调试

- Cursor：**查看 → 输出 → Hooks**。
- 手动模拟 post-commit（在仓库根、且刚完成一次 commit 后较有意义）：

  ```bash
  npm run post-commit:run
  ```

## 安全与隐私

- `HANDOFF.json` / `AGENT_SESSION_LOG.md` / commit message 可能包含**用户原话**；敏感环境请自行脱敏、或改为不提交上述文件（需同步改流程）。

## 与业务代码的关系

- **Harness** 只解决「会话边界 + Git + 给下一个 Agent 的上下文」。
- **抖店 / Playwright 自动化** 在 `src/features/`、`src/utils/` 等目录实现，二者互不替代。
