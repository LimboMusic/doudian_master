# Agent Harness（会话交接与 Git 日志）

本目录集中存放 **Cursor Agent 会话收尾、机读交接、Git 提交后写日志** 相关脚本；业务自动化代码仍在 `src/` 等目录，与此分离。

## 目录结构

| 路径 | 作用 |
|------|------|
| **`hooks/prompt-session-end.mjs`** | Cursor **`beforeSubmitPrompt`**：收尾词触发 → 可选 **`AGENT_TODOLIST.md`** 行勾选、`git commit`、写 `HANDOFF.json` / `AGENT_SESSION_LOG.md`、更新 `.data/session-log-anchor`。支持 **`generation_id` 防抖**（见下）。 |
| **`hooks/after-agent-response.mjs`** | **`afterAgentResponse`**：把本轮助手最终回复写入 **`.data/harness-last-response.json`**（短缓存，供 `stop` 使用）。 |
| **`hooks/agent-stop.mjs`** | **`stop`**：一轮 Agent 结束且用户未发收尾词时，追加 **`AGENT_SESSION_LOG.md`** 的「Agent 轮次结束」小节、合并 **`HANDOFF.json`** 的 `last_agent_turn`、可选提交 `chore: agent turn handoff (stop hook)`。**不**更新 `session-log-anchor`（与用户收尾互补）。 |
| **`hooks/before-shell-safety.mjs`** | **`beforeShellExecution`**：对终端命令做 **allow / deny / ask** 策略（`rm -rf /`、`mkfs`/`dd`、可疑 `curl` 鉴权头等）。 |
| **`hooks/pre-tool-safety.mjs`** | **`preToolUse`**（仅 **`Shell`**）：与上相同逻辑，避免仅走工具路径时绕过 Shell 审计。 |
| **`hooks/after-file-verify.mjs`** | **`afterFileEdit`（`Write`）**：命中 `src/` 等路径的保存后可自动跑验证并写 **`.data/harness-verify.json`**；默认关闭，见 **`HARNESS_AFTER_EDIT_VERIFY`**。 |
| **`hooks/session-start-context.mjs`** | **`sessionStart`**：注入 `HANDOFF.json`；多根工作区时用 **`workspace_roots` + `cwd`** 选对根目录。 |
| **`cli/end-session.mjs`** | **非 Cursor**：`npm run harness:end`（或 `node harness/cli/end-session.mjs`）走与用户收尾**同一套**归档逻辑（跳过「收尾词」匹配）。 |
| **`lib/`** | 共享：`session-end-core.mjs`、`verify-evidence.mjs`、`workspace-root.mjs`、`debounce.mjs`、`shell-safety.mjs`、`git-utils.mjs`。 |
| **`git/run-post-commit.mjs`** | Git **`post-commit`** 入口（纯 Node，Win / Mac 一致）：调用下方脚本，并在 `AGENT_UPDATE_LOG.md` / `AGENT_SESSION_LOG.md` / `HANDOFF.json` 有变更时执行 `chore: sync log files`。 |
| **`git/update-log-append-commit.mjs`** | 每次 commit 后向 **`AGENT_UPDATE_LOG.md`** 追加一条；跳过 `chore: sync log files` 等同步类提交，避免重复记条。 |

仓库根目录仍保留（Cursor / Git 约定）：

- **`.cursor/hooks.json`** — 注册上述事件与 `command: node harness/hooks/...`。
- **`.githooks/post-commit`** — 一行 `exec node .../harness/git/run-post-commit.mjs`。

根目录 **数据与产物**（非本目录内文件）：

| 文件 | 说明 |
|------|------|
| `HANDOFF.json` | 结构化交接；含可选 **`last_agent_turn`**；在存在成功验证记录时含 **`last_verification`** 摘要。 |
| `AGENT_SESSION_LOG.md` | 「Session 结束」与「Agent 轮次结束」两类小节 + git 摘要。 |
| `AGENT_UPDATE_LOG.md` | 与「每一次 commit」对齐的更新记录。 |
| `AGENT_TODOLIST.md` | 可选；收尾提示中含 `1.1` 等序号时可自动勾选。 |
| `.data/session-log-anchor` | 本地锚点（通常 gitignore），用于「自上一 Session」的 diff 范围。 |
| `.data/harness-last-response.json` | **`afterAgentResponse`** 缓存（gitignore）。 |
| `.data/harness-debounce.json` | 用户收尾防抖状态（gitignore）。 |
| `.data/harness-agent-stop.json` | `stop` hook 防抖状态（gitignore）。 |
| `.data/harness-verify.json` | 验证证据：`ok`、`verified_at`、**`tree_signature`**（与 `src/` 等路径工作区快照绑定）；失败时也会写入 `ok:false` 便于排查（gitignore）。 |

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
- **防抖**：极短时间内的重复提交，或 **相同 `generation_id`** 在 **`HARNESS_DEBOUNCE_MS`（默认 45s）** 内，会跳过第二次全流程（设 **`HARNESS_FORCE_END=1`** 可强制）。详见 **`harness/lib/debounce.mjs`**。
- **多根工作区**：优先 **当前 `cwd` 所在的、且含 `.git` 的 `workspace_roots` 项**，避免总用 `workspace_roots[0]`。见 **`pickWorkspaceRoot`**。
- 若有未提交变更：执行 `git add -A` 与 `git commit`（成功时 **`AGENT_UPDATE_LOG.md` 由 post-commit 链追加**）。
- 写入 **`HANDOFF.json`**、追加 **`AGENT_SESSION_LOG.md`**，并尽量提交：`chore: handoff & session log (cursor hook)`。
- 更新 **`.data/session-log-anchor`** 为最终 `HEAD`。

### 2. Agent 一轮结束但用户未说「完成」

- **`afterAgentResponse`** 写入 `.data/harness-last-response.json`。
- **`stop`**（`status` 为 `completed` / `error` / `aborted`）读取缓存，追加 **「Agent 轮次结束」** 小节（含 **`git diff --stat`**），并写入 **`HANDOFF.json`** 的 **`last_agent_turn`**。可与用户收尾合并阅读；**不**替代锚点更新。
- **`stop`** 自带时间窗防抖（**`HARNESS_AGENT_STOP_DEBOUNCE_MS`**，默认 12s，同指纹跳过）；**`HARNESS_FORCE_STOP=1`** 强制。

### 3. 终端 / CI 收尾（无 `beforeSubmitPrompt`）

```bash
npm run harness:end
# 或指定提示文案、根目录：
node harness/cli/end-session.mjs --message="完成" --root=/path/to/repo
```

环境变量：**`HARNESS_ROOT`**、**`HARNESS_GENERATION_ID`**、**`HARNESS_CONVERSATION_ID`**（可选）。与用户收尾共用 **`HARNESS_FORCE_END`** / 防抖配置。

### 4. 任意 `git commit`

触发 **`post-commit`** → `harness/git/run-post-commit.mjs` → 更新 `AGENT_UPDATE_LOG.md`；若日志类文件仍有未提交修改，再自动 **`chore: sync log files`**（带 `SKIP_UPDATE_LOG=1`）。

### 5. 新开 Agent 会话

**`sessionStart`** 运行 `harness/hooks/session-start-context.mjs`，把 **`HANDOFF.json`** 注入上下文，便于接续上一段任务。

### 6. Shell / 工具安全绳

- **`beforeShellExecution`**：审计集成终端里将要执行的命令。
- **`preToolUse` + `Shell`**：审计 Agent 发起的 Shell 工具调用。
- 策略见 **`harness/lib/shell-safety.mjs`**（可按团队规范扩展）。

### 7. 验证证据与收尾门禁（不凭模型自证）

目标：用 **子进程 exit 0 + 工作区签名** 作为「真的跑过检查」的证据（见响水大米一文中的边界层思路）。

| 变量 | 默认 | 含义 |
|------|------|------|
| **`HARNESS_REQUIRE_VERIFY`** | 未设 | 设为 **`1`** 时：若相关路径有未提交变更且证据无效，**`beforeSubmitPrompt`** 对收尾词返回 **`continue: false`**（本轮不跑归档）；**`npm run harness:end`** **退出码 1**。门禁满足后照常 `commit` + 写 HANDOFF。若仅在收尾流程中途出现竞态未满足门禁，会 **跳过 `git commit`** 并在 `hook_note` 中说明。 |
| **`HARNESS_AFTER_EDIT_VERIFY`** | 未设 | 设为 **`1`** 时：Agent **`Write`** 保存命中文件后自动执行验证命令（可能很频繁，按需开启）。 |
| **`HARNESS_VERIFY_CMD`** | `npm run build` | 验证命令（非 npm 形式时会走 `cmd.exe /c` 或 `/bin/sh -c`）。 |
| **`HARNESS_VERIFY_PATHSPECS`** | `src package.json tsconfig.json` | 空格分隔的路径前缀；用于判断「哪些改动触发门禁」及 **`tree_signature`**。 |
| **`HARNESS_VERIFY_MAX_AGE_MS`** | `600000`（10 分钟） | 成功验证在多久内视为有效，超时需重跑。 |

证据文件：**`.data/harness-verify.json`**（由 **`harness/lib/verify-evidence.mjs`** 维护）。仅当最近一次验证 **`ok: true`** 且 **`tree_signature`** 与当前工作区一致且在时效内，门禁才放行提交类收尾。

### 8. 认知层：用户纠结时自动切换推理框架（可选）

启用 **`HARNESS_AUTO_MODE_SWITCH=1`** 后：

- `beforeSubmitPrompt` 会记录用户提示中的“挫败信号”（例如 *不对/还是不行/又报错/卡住* 等）到 **`.data/harness-cognitive.json`**（模型看不见、仅供 hook 判断）。
- 当 Agent 一轮结束（`stop`，且 `status=completed`）时，若在时间窗内累计达到阈值，hook 会返回 **`followup_message`**，要求 Agent 明确声明“我将切换到 X 模式，因为 Y”，并按该模式重试一轮。

相关参数：

| 变量 | 默认 | 含义 |
|------|------|------|
| **`HARNESS_AUTO_MODE_SWITCH`** | 未设 | 设为 **`1`** 启用自动切换。 |
| **`HARNESS_FRUSTRATION_WINDOW_MS`** | 20 分钟 | 挫败信号统计窗口。 |
| **`HARNESS_FRUSTRATION_MIN_HITS`** | 2 | 窗口内最少命中次数才触发 followup。 |
| **`HARNESS_FRUSTRATION_MAX_FOLLOWUPS`** | 1 | 窗口内最多自动 followup 次数（防打扰/防循环）。 |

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
