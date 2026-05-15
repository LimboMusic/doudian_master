# Cursor Hooks 使用统计

> **自动生成**：由 `harness/lib/run-hook.mjs` 包装各 hook 写入；关闭追踪：`HARNESS_HOOK_USAGE_TRACK=0`；仅 JSON 不写此文：`HARNESS_HOOK_USAGE_MD=0`。路径：`HARNESS_HOOK_USAGE_MD_PATH`。

- **更新时间（UTC+8）**：2026-05-13 21:54:56
- **数据文件**：`.data/hook-usage.json`（不计入 git）

## 汇总（按调用次数降序）

| Cursor 事件 | Hook 脚本 | 说明 | 调用次数 | 失败次数 | 平均耗时 (ms) | 最近退出码 | 最近调用 (UTC+8) |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| postToolUse | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 5 | 0 | 86 | 0 | 2026-05-13 21:54:49 |
| afterFileEdit | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 2 | 0 | 56 | 0 | 2026-05-13 21:54:48 |
| afterFileEdit | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 2 | 0 | 62 | 0 | 2026-05-13 21:54:48 |
| afterFileEdit | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 2 | 0 | 60 | 0 | 2026-05-13 21:54:48 |
| afterFileEdit | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 2 | 0 | 62 | 0 | 2026-05-13 21:54:48 |
| afterFileEdit | `after-file-readme-features.mjs` | 保存 feature 注册或模块后刷新根 README 功能表（可 HARNESS_SKIP_README_FEATURES_SYNC） | 1 | 0 | 52 | 0 | 2026-05-13 21:54:32 |
| afterFileEdit | `after-file-sync-hook-docs.mjs` | 保存 harness/hooks、hooks.json 或 hook 描述 JSON 后刷新 docs/harness/hooks/*.md（HARNESS_SKIP_HOOK_DOC_SYNC）；人类读 docs/harness/human/、AI 约定见 docs/harness/code/ | 1 | 0 | 60 | 0 | 2026-05-13 21:54:32 |
| beforeShellExecution | `before-shell-safety.mjs` | 执行 Shell 前审计命令风险（只读/网络/destructive），返回 allow/deny/ask | 1 | 0 | 52 | 0 | 2026-05-13 21:54:56 |
| preToolUse | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 1 | 0 | 51 | 0 | 2026-05-13 21:54:55 |

## 最近调用（最多 300 条，新在上）

| 时间 (UTC+8) | 事件 | 触发 | 脚本 | 说明 | 耗时 ms | 退出码 |
| --- | --- | --- | --- | --- | ---: | ---: |
| 2026-05-13 21:54:56 | beforeShellExecution | 终端 Shell: cd "c:/Users/Administrator/Desktop/FMajor/鎶栧簵/doudian_master" && npm run build && npm run sync:hook-docs && npm run sync:harness-skill | `before-shell-safety.mjs` | 执行 Shell 前审计命令风险（只读/网络/destructive），返回 allow/deny/ask | 52 | 0 |
| 2026-05-13 21:54:55 | preToolUse | Shell: cd "c:/Users/Administrator/Desktop/FMajor/鎶栧簵/doudian_master" && npm run build && npm run sync:hook-docs && npm run sync:harness-skill | `pre-tool-safety.mjs` | Agent 调用 Shell 工具前做与终端一致的安全审计 | 51 | 0 |
| 2026-05-13 21:54:49 | postToolUse | Write: harness/hooks/after-file-sync-feature-mcp-docs.mjs | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 94 | 0 |
| 2026-05-13 21:54:48 | afterFileEdit | 保存: harness/hooks/after-file-sync-feature-mcp-docs.mjs | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 61 | 0 |
| 2026-05-13 21:54:48 | afterFileEdit | 保存: harness/hooks/after-file-sync-feature-mcp-docs.mjs | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 61 | 0 |
| 2026-05-13 21:54:48 | afterFileEdit | 保存: harness/hooks/after-file-sync-feature-mcp-docs.mjs | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 64 | 0 |
| 2026-05-13 21:54:48 | afterFileEdit | 保存: harness/hooks/after-file-sync-feature-mcp-docs.mjs | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 59 | 0 |
| 2026-05-13 21:54:45 | postToolUse | Read: harness/hooks/after-file-sync-feature-mcp-docs.mjs | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 85 | 0 |
| 2026-05-13 21:54:38 | postToolUse | Read: harness/hooks/after-file-sync-feature-mcp-docs.mjs | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 85 | 0 |
| 2026-05-13 21:54:33 | postToolUse | Write: harness/README.md | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 87 | 0 |
| 2026-05-13 21:54:32 | afterFileEdit | 保存: harness/README.md | `after-file-sync-hook-docs.mjs` | 保存 harness/hooks、hooks.json 或 hook 描述 JSON 后刷新 docs/harness/hooks/*.md（HARNESS_SKIP_HOOK_DOC_SYNC）；人类读 docs/harness/human/、AI 约定见 docs/harness/code/ | 60 | 0 |
| 2026-05-13 21:54:32 | afterFileEdit | 保存: harness/README.md | `after-file-sync-feature-mcp-docs.mjs` | 保存 src/features 后刷新 tests/mcp/features/*.md 与 src/features/*/README.md 的 AUTO 区块（HARNESS_SKIP_FEATURE_MCP_DOC_SYNC） | 62 | 0 |
| 2026-05-13 21:54:32 | afterFileEdit | 保存: harness/README.md | `after-file-sync-harness-skill.mjs` | 保存 docs/、harness/ 后镜像到 .cursor/skills/harness-session-framework/_synced（可 HARNESS_SKIP_CURSOR_SKILL_SYNC） | 59 | 0 |
| 2026-05-13 21:54:32 | afterFileEdit | 保存: harness/README.md | `after-file-verify.mjs` | 保存后可选跑验证命令并写入 .data/harness-verify.json（HARNESS_AFTER_EDIT_VERIFY=1） | 60 | 0 |
| 2026-05-13 21:54:32 | afterFileEdit | 保存: harness/README.md | `after-file-readme-features.mjs` | 保存 feature 注册或模块后刷新根 README 功能表（可 HARNESS_SKIP_README_FEATURES_SYNC） | 52 | 0 |
| 2026-05-13 21:54:32 | afterFileEdit | 保存: harness/README.md | `after-file-standards.mjs` | afterFileEdit：按路径提示 docs/<域>/code/ 规范与 human/README（stdout reminder） | 53 | 0 |
| 2026-05-13 21:54:12 | postToolUse | Write: README.md | `post-tool-runtime.mjs` | 工具成功后向 .data/harness-runtime.json 追加一条成功轨迹 | 79 | 0 |
