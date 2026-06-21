# Dual-track hooks (Track A + Track B)

> Reference: superscope-services `.cursor/hooks.json` + `docs/harness/cursor-hooks.md`.


Cursor hooks in mature repos split into **two rails** registered in the same `.cursor/hooks.json`:

## Responsibility split

| Rail | Path | Cursor events | Purpose |
|------|------|---------------|---------|
| **Track A** | Repo-root `hooks/` | `afterFileEdit`, `beforeSubmitPrompt`, `stop` (first) | Domain doc regen + explicit **commit** triggers |
| **Track B** | `harness/` or `tools/harness/hooks/` | `sessionStart`, `beforeSubmitPrompt`, `afterAgentResponse`, `stop`, `postToolUse*`, `beforeShellExecution` | Session handoff, runtime trail, shell audit |

**Do not merge paths** — Track A and Track B are complementary.

## Trigger phrase separation

Shared module: `harness/lib/session-phrases.mjs` (or `tools/harness/lib/session-phrases.mjs`).

| Constant | Used by | Phrases (examples) |
|----------|---------|-------------------|
| `COMMIT_TRIGGER_PHRASES` | Track A `hooks/prompt-auto-commit.mjs` | `提交`, `自动提交`, `git commit`, `/commit`, `commit` |
| `SESSION_END_PHRASES` | Track B `prompt-session-end.mjs` | `完成`, `收尾`, `done`, `finished`, … |

**Important:** Track A must **not** include session-end words like `完成` / `收尾` — avoids double-trigger with Track B handoff.

## superscope-services example (dual rail)

```json
{
  "version": 1,
  "hooks": {
    "beforeSubmitPrompt": [
      {
        "command": "node --import ./hooks/lib/load-hook-env.mjs ./hooks/prompt-auto-commit.mjs",
        "timeout": 120
      },
      {
        "command": "node --import ./tools/harness/lib/load-harness-env.mjs ./tools/harness/lib/run-hook.mjs beforeSubmitPrompt ./tools/harness/hooks/prompt-session-end.mjs",
        "timeout": 120
      }
    ],
    "sessionStart": [{
      "command": "node --import ./tools/harness/lib/load-harness-env.mjs ./tools/harness/lib/run-hook.mjs sessionStart ./tools/harness/hooks/session-start-context.mjs",
      "timeout": 30
    }],
    "stop": [
      {
        "command": "node --import ./hooks/lib/load-hook-env.mjs ./hooks/agent-stop-auto-commit.mjs",
        "timeout": 90,
        "loop_limit": 3
      },
      {
        "command": "node --import ./tools/harness/lib/load-harness-env.mjs ./tools/harness/lib/run-hook.mjs stop ./tools/harness/hooks/agent-stop.mjs",
        "timeout": 120,
        "loop_limit": 5
      }
    ]
  }
}
```

Track A `afterFileEdit` hooks (domain-specific): airflow docs, shop-ops docs, seller-summary docs — **superscope-specific optional patterns**.

## doudian_master example (single rail, dual-host)

doudian_master 的 `harness/` 现已 **双宿主**（Cursor + Claude Code）：同一套 `lib/` + `hooks/` 经 `lib/io.mjs` 适配层自动检测宿主，分别在 `.cursor/hooks.json` 与 `.claude/settings.json` 注册。下面是 Cursor 侧（Track B only）：

```json
{
  "hooks": {
    "sessionStart": [{
      "command": "node --import ./harness/lib/load-harness-env.mjs harness/lib/run-hook.mjs sessionStart harness/hooks/session-start-context.mjs",
      "timeout": 30
    }],
    "stop": [{
      "command": "node --import ./harness/lib/load-harness-env.mjs harness/lib/run-hook.mjs stop harness/hooks/agent-stop.mjs",
      "timeout": 120,
      "loop_limit": 5
    }]
  }
}
```

To add Track A: **merge** new entries into existing `.cursor/hooks.json` — never overwrite domain hooks.

## Claude Code 注册（`.claude/settings.json`）

同一批 hook 在 Claude Code 下用 `hooks` 键注册（合并进已有 settings，勿覆盖）。事件名映射见 `harness/README.md` §「双宿主」表；要点：

- 无 `afterAgentResponse` → 回复缓存改由 `Stop` 读 `transcript_path` 补写；
- Shell 安全用 `PreToolUse(matcher: "Bash")` → `pre-tool-safety.mjs`；
- 编辑后文档同步用 `PostToolUse(matcher: "Write|Edit")`；工具轨迹用 `PostToolUse(matcher: "*")`。

```json
{
  "hooks": {
    "SessionStart": [{ "hooks": [{ "type": "command", "command": "node --import ./harness/lib/load-harness-env.mjs harness/lib/run-hook.mjs SessionStart harness/hooks/session-start-context.mjs", "timeout": 30 }] }],
    "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "node --import ./harness/lib/load-harness-env.mjs harness/lib/run-hook.mjs UserPromptSubmit harness/hooks/prompt-session-end.mjs", "timeout": 120 }] }],
    "Stop": [{ "hooks": [{ "type": "command", "command": "node --import ./harness/lib/load-harness-env.mjs harness/lib/run-hook.mjs Stop harness/hooks/agent-stop.mjs", "timeout": 120 }] }],
    "PreToolUse": [{ "matcher": "Bash", "hooks": [{ "type": "command", "command": "node --import ./harness/lib/load-harness-env.mjs harness/lib/run-hook.mjs PreToolUse harness/hooks/pre-tool-safety.mjs", "timeout": 30 }] }]
  }
}
```

> 宿主由 `harness/lib/io.mjs` 的 `readInput()` 自动检测（Claude Code stdin 带 `hook_event_name`），脚本无需关心当前宿主。

## Environment files

| Rail | Env loader | Default env file |
|------|------------|------------------|
| Track A | `hooks/lib/load-hook-env.mjs` | `hooks/harness.env` (`SCOPE_*` vars) |
| Track B | `harness/lib/load-harness-env.mjs` | `harness/harness.env` (`HARNESS_*` vars) |

## run-hook wrapper

All Track B hooks should go through `run-hook.mjs` for usage tracking and optional prompt audit:

```text
node --import ./harness/lib/load-harness-env.mjs ./harness/lib/run-hook.mjs <event> ./harness/hooks/<script>.mjs
```

See [hook-integration.md](hook-integration.md).
